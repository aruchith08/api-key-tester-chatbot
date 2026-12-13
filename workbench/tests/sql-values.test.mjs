import test from 'node:test';
import assert from 'node:assert/strict';
import {decimalText,serializeArrowRows} from '../src/sql-values.js';
function words(n){let u=BigInt.asUintN(128,n);return Uint32Array.from({length:4},(_,i)=>Number((u>>BigInt(32*i))&0xffffffffn));}
test('integer aggregate preserves full precision',()=>assert.equal(decimalText(words(900719925474099312345n),0,128),'900719925474099312345'));
test('negative fixed point and zero padding',()=>{assert.equal(decimalText(words(-12345n),3,128),'-12.345');assert.equal(decimalText(words(5n),3,128),'0.005');assert.equal(decimalText(words(0n),2,128),'0.00');});
test('Arrow vectors preserve numeric values and null',()=>{
  const values=[[words(42n),null],[9007199254740993n,2n]];
  const table={numRows:2,schema:{fields:[{name:'total',type:{scale:0,precision:38,bitWidth:128}},{name:'wide',type:{}}]},getChildAt:j=>({get:i=>values[j][i]})};
  assert.deepEqual(serializeArrowRows(table),[{total:'42',wide:'9007199254740993'},{total:null,wide:'2'}]);
});
