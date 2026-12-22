export function parseCsv(text:string):string[][]{
  const rows:string[][]=[];let row:string[]=[];let field="";let quoted=false;
  const input=text.replace(/^\uFEFF/,"");
  for(let i=0;i<input.length;i++){
    const ch=input[i];
    if(ch==='"'){if(quoted&&input[i+1]==='"'){field+='"';i++;}else quoted=!quoted;}
    else if(ch===","&&!quoted){row.push(field.trim());field="";}
    else if((ch==='\n'||ch==='\r')&&!quoted){if(ch==='\r'&&input[i+1]==='\n')i++;row.push(field.trim());if(row.some(Boolean))rows.push(row);row=[];field="";}
    else field+=ch;
  }
  if(quoted)throw new Error("Guillemets CSV non fermés.");
  row.push(field.trim());if(row.some(Boolean))rows.push(row);
  return rows;
}
export function studentRows(text:string){
  const [header,...rows]=parseCsv(text);
  if(!header||header.map(v=>v.toLowerCase()).join(",")!=="matricule,nom,prenom,classe")throw new Error("En-tête attendu : matricule,nom,prenom,classe.");
  return rows.map((r,i)=>({line:i+2,login:(r[0]??"").trim().toUpperCase(),lastName:r[1]??"",firstName:r[2]??"",className:r[3]??""}));
}
