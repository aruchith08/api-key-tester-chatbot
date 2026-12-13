// Per-run worker. SQL is executed only on a fresh, disposable local database.
import {serializeArrowRows} from './sql-values.js';
import {createLocalDuckWorker} from './duck-worker.js';
const cap=65536;
const encode=value=>JSON.stringify(value,(_k,v)=>typeof v==='bigint'?String(v):v,2);
self.onmessage=async ({data})=>{
  let db,conn,worker,releaseWorker;
  try{
    if(!['duckdb','postgres'].includes(data?.engine)||typeof data.sql!=='string'||data.sql.length>16000)throw Error('Invalid SQL request.');
    let rows,columns;
    if(data.engine==='postgres'){
      const {PGlite}=await import('@electric-sql/pglite');
      db=new PGlite();
      await db.waitReady;
      const result=await db.query(data.sql);
      rows=result.rows.slice(0,200);columns=result.fields.map(f=>f.name);
    }else{
      const duck=await import('@duckdb/duckdb-wasm');
      const wasm=(await import('@duckdb/duckdb-wasm/dist/duckdb-mvp.wasm?url')).default;
      const workerUrl=(await import('@duckdb/duckdb-wasm/dist/duckdb-browser-mvp.worker.js?url')).default;
      const local=await createLocalDuckWorker(workerUrl,wasm);
      worker=local.worker;releaseWorker=local.release;
      db=new duck.AsyncDuckDB(new duck.VoidLogger(),worker);
      await local.guard(db.instantiate(local.wasmUrl));
      local.revoke();
      await local.guard(db.open({query:{castBigIntToDouble:false},maximumThreads:1}));
      conn=await local.guard(db.connect());
      if(data.csv instanceof ArrayBuffer){
        if(data.csv.byteLength>5*1024*1024)throw Error('CSV exceeds 5 MB.');
        await local.guard(db.registerFileBuffer('input.csv',new Uint8Array(data.csv)));
      }
      const result=await local.guard(conn.query(data.sql));
      columns=result.schema.fields.map(f=>f.name);
      rows=serializeArrowRows(result);
    }
    const output=encode({columns,rows,notice:'At most 200 rows shown; fresh database per run. Wide integers and decimals use exact strings.'});
    if(output.length>cap)throw Error('Result exceeds 64 KB; use LIMIT or aggregate your query.');
    self.postMessage({ok:true,output});
  }catch(e){self.postMessage({ok:false,error:String(e?.message||e).slice(0,1000)});}
  finally{
    try{await conn?.close();}catch{}
    try{if(data.engine==='postgres')await db?.close();else await db?.terminate();}catch{}
    if(releaseWorker)releaseWorker();else worker?.terminate();
  }
};
