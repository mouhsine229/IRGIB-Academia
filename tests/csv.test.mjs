import test from "node:test";
import assert from "node:assert/strict";
import {parseCsv,studentRows} from "../src/lib/csv.ts";

test("CSV preserves quoted commas and escaped quotes",()=>{
  assert.deepEqual(parseCsv('nom,texte\r\n"A,B","dit ""bonjour"""'),[["nom","texte"],["A,B",'dit "bonjour"']]);
});
test("student import normalizes identifiers and keeps line numbers",()=>{
  assert.deepEqual(studentRows("matricule,nom,prenom,classe\n abc01 ,Nom,Prénom,Classe A"),[{line:2,login:"ABC01",lastName:"Nom",firstName:"Prénom",className:"Classe A"}]);
});
test("malformed CSV and unexpected headers are rejected",()=>{
  assert.throws(()=>parseCsv('a,"b'));assert.throws(()=>studentRows("nom,prenom\nA,B"));
});
