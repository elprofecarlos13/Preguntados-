// Generates SQL to be run privately in the approved project's SQL editor. Does not connect.
import {randomBytes,createHash} from 'node:crypto';
const kind=process.argv[2];
if(!['class','general'].includes(kind)){
 console.error('Usage: node provision-room.mjs class "Sala Azul" OR node provision-room.mjs general "General"');process.exit(1);
}
const name=process.argv[3]||'Sala';
if(!name.trim()||name.length>50){console.error('Invalid room name');process.exit(1);}
const code=kind==='general'?'GENERAL':randomBytes(6).toString('hex').toUpperCase();
const hash=createHash('sha256').update(code).digest('hex');
const quoted=name.replaceAll("'","''");
console.log('-- Keep the code private for classroom rooms; share only with students in class.');
console.log('Code: '+code);
console.log("insert into preguntados_private.rooms(name, code_hash, kind, enabled, expires_at, max_players) values ('"+quoted+"','"+hash+"','"+kind+"',true,now()+interval '"+(kind==='class'?'7 days':'90 days')+"',"+(kind==='class'?60:500)+");");
