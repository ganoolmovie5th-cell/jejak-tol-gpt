import test from 'node:test';import assert from 'node:assert/strict';
import {operatorSelection,selectOperator} from '../lib/operator-selection.mjs';
test('operator selection preserves other groups and rows hidden by filters',()=>{
 const visible=[{id:'a1',operator:'astra'},{id:'a2',operator:'astra'},{id:'s1',operator:'serbaraja'}],selected=new Set(['a1','s1','hidden']);
 assert.deepEqual(operatorSelection(visible,selected,'astra'),{count:1,total:2,checked:false,indeterminate:true});
 selectOperator(visible,selected,'astra',true);assert(operatorSelection(visible,selected,'astra').checked);
 selectOperator(visible,selected,'astra',false);assert.deepEqual([...selected],['s1','hidden']);
 assert.deepEqual(operatorSelection([],selected,'astra'),{count:0,total:0,checked:false,indeterminate:false});
});
