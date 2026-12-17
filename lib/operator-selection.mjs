export function operatorSelection(rows,selected,operator){
 const items=rows.filter(row=>row.operator===operator),count=items.filter(row=>selected.has(row.id)).length;
 return {count,total:items.length,checked:items.length>0&&count===items.length,indeterminate:count>0&&count<items.length};
}
export function selectOperator(rows,selected,operator,checked){for(const row of rows)if(row.operator===operator){if(checked)selected.add(row.id);else selected.delete(row.id);}}
