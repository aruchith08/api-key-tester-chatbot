// Bounded, inert CSV/TSV preview only. No formulas, HTML or execution.
export function parseDelimitedPreview(input:string,delimiter:','|'\t'):{rows:string[][];truncated:boolean}{
  if(new TextEncoder().encode(input).length>1048576)throw Error('Preview exceeds 1 MB.');
  if(delimiter!==','&&delimiter!=='\t')throw Error('Invalid delimiter.');
  const rows:string[][]=[];let row:string[]=[],field='',quoted=false,closed=false,truncated=false;
  const maxRows=200,maxCols=50,maxCell=4096;
  function pushField(){
    if(row.length<maxCols)row.push(field);else truncated=true;
    field='';closed=false;
  }
  function pushRow(){pushField();rows.push(row);row=[];}
  const text=input.startsWith('\uFEFF')?input.slice(1):input;
  if(!text)return {rows,truncated};
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(quoted){
      if(ch==='"'){if(text[i+1]==='"'){if(field.length<maxCell)field+='"';else truncated=true;i++;}else{quoted=false;closed=true;}}
      else if(field.length<maxCell)field+=ch;else truncated=true;
      continue;
    }
    if(ch===delimiter){pushField();continue;}
    if(ch==='\n'||ch==='\r'){
      if(ch==='\r'&&text[i+1]==='\n')i++;
      pushRow();
      if(rows.length>=maxRows&&i<text.length-1)return {rows,truncated:true};
      continue;
    }
    if(closed)throw Error('Invalid quoted field.');
    if(ch==='"'){if(field.length!==0)throw Error('Unexpected quote.');quoted=true;continue;}
    if(field.length<maxCell)field+=ch;else truncated=true;
  }
  if(quoted)throw Error('Unclosed quoted field.');
  if(row.length||field.length||closed||text.endsWith(delimiter))pushRow();
  return {rows,truncated};
}
