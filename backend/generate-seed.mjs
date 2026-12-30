// Reads the approved local question bank and generates SQL without modifying the DB.
import fs from 'node:fs';
import vm from 'node:vm';
const file=new URL('../preguntas.js',import.meta.url);
const src=fs.readFileSync(file,'utf8');
const bank=vm.runInNewContext(src+'\nBANCO_PREGUNTAS;',Object.create(null),{timeout:300});
const expected=['lengua','naturales','sociales','matematicas','tecnologia','entretenimiento','cultura'];
const quote=v=>"'"+String(v).replaceAll("'","''")+"'";
// Keep category-local IDs stable when new categories or appended questions are added.
// Append new questions inside each category; preserve explicit IDs if the bank provides them.
const rows=[];
const ids=new Set();
for(const category of expected){
  if(!Array.isArray(bank[category]?.preguntas)||bank[category].preguntas.length<5)throw Error('Invalid category '+category);
  bank[category].preguntas.forEach((q,index)=>{
    if(typeof q.pregunta!=='string'||q.pregunta.length>500||!Array.isArray(q.opciones)||q.opciones.length!==4||
      q.opciones.some(option=>typeof option!=='string')||!Number.isInteger(q.correcta)||q.correcta<0||q.correcta>3)throw Error('Invalid question '+category+' '+index);
    const id=typeof q.id==='string'&&q.id.trim()?q.id.trim():category+'-'+(index+1);
    if(!/^[a-z0-9_-]{1,100}$/i.test(id)||ids.has(id))throw Error('Invalid or duplicate question ID '+id);
    ids.add(id);
    rows.push('('+[quote(id),quote(category),quote(q.pregunta),quote(JSON.stringify(q.opciones))+'::jsonb',q.correcta].join(',')+')');
  });
}
const sql='-- Generated from preguntas.js; apply only after schema.sql.\nbegin;\ninsert into preguntados_private.questions(id,category,question,options,correct_option) values\n'+rows.join(',\n')+'\non conflict(id) do update set category=excluded.category,question=excluded.question,options=excluded.options,correct_option=excluded.correct_option,enabled=true;\ncommit;\n';
fs.writeFileSync(new URL('./seed.sql',import.meta.url),sql);
console.log('Generated '+rows.length+' questions.');
