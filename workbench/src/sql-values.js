// Arrow DECIMAL values are scaled signed integers, not JavaScript floats.
// Read raw words before Arrow's toJSON can introduce quoted numeric wrappers.
export function decimalText(value,scale,bitWidth){
  if(!Number.isInteger(scale)||Math.abs(scale)>1000)throw Error('Unsupported decimal scale.');
  let n;
  if(ArrayBuffer.isView(value)&&value.BYTES_PER_ELEMENT===4&&(value.length===4||value.length===8)){
    n=0n;
    for(let i=value.length-1;i>=0;i--)n=(n<<32n)|BigInt(value[i]>>>0);
    n=BigInt.asIntN(value.length*32,n);
    if(bitWidth&&bitWidth!==value.length*32)throw Error('Invalid decimal width.');
  }else if(typeof value==='bigint')n=value;
  else if(typeof value==='string'&&/^-?\d+$/.test(value))n=BigInt(value);
  else throw Error('Unsupported decimal value; cast it to VARCHAR in SQL.');
  const sign=n<0n?'-':'';
  let digits=(n<0n?-n:n).toString();
  if(scale<=0)return sign+digits+'0'.repeat(-scale);
  digits=digits.padStart(scale+1,'0');
  return sign+digits.slice(0,-scale)+'.'+digits.slice(-scale);
}
export function serializeArrowRows(table,limit=200){
  const fields=table.schema.fields;
  const vectors=fields.map((_,i)=>table.getChildAt(i));
  return Array.from({length:Math.min(table.numRows,limit)},(_,i)=>Object.fromEntries(fields.map((field,j)=>{
    const value=vectors[j].get(i);
    if(value==null)return [field.name,null];
    const type=field.type;
    if(Number.isInteger(type.scale)&&Number.isInteger(type.precision))return [field.name,decimalText(value,type.scale,type.bitWidth)];
    if(typeof value==='bigint')return [field.name,value.toString()];
    return [field.name,value];
  })));
}
