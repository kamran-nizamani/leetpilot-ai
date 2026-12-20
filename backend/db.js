import {DatabaseSync} from 'node:sqlite'
import {randomUUID} from 'node:crypto'
import {requireThat, hash} from './domain.js'

export function storage(path){
  const db=new DatabaseSync(path)
  db.exec('PRAGMA busy_timeout=3000; PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON')
  const version=db.prepare('PRAGMA user_version').get().user_version
  requireThat(version<=1,'Newer database version. Use a matching build.')
  if(version===0) db.exec(`
    BEGIN IMMEDIATE;
    CREATE TABLE attempts(
      id TEXT PRIMARY KEY, identity TEXT UNIQUE, root TEXT, depth INTEGER, stamp TEXT,
      problem TEXT, code TEXT, code_hash TEXT, source TEXT, guidance TEXT, previous TEXT
    );
    CREATE TABLE runs(
      id TEXT PRIMARY KEY, attempt TEXT REFERENCES attempts(id) ON DELETE CASCADE, report TEXT
    );
    CREATE TABLE confirmations(
      attempt TEXT PRIMARY KEY REFERENCES attempts(id) ON DELETE CASCADE, stamp TEXT
    );
    CREATE TABLE jobs(
      id TEXT PRIMARY KEY, attempt TEXT REFERENCES attempts(id) ON DELETE CASCADE,
      repo TEXT, branch TEXT, state TEXT, tries INTEGER DEFAULT 0, due INTEGER DEFAULT 0,
      error TEXT, link TEXT
    );
    CREATE TABLE events(stamp TEXT, name TEXT, attempt TEXT REFERENCES attempts(id) ON DELETE CASCADE);
    PRAGMA user_version=1;
    COMMIT;`)
  db.exec("UPDATE jobs SET state='Queued' WHERE state='Syncing'")
  function transaction(fn){
    db.exec('BEGIN IMMEDIATE')
    try {const out=fn();db.exec('COMMIT');return out}
    catch(e){db.exec('ROLLBACK');throw e}
  }
  const event=(name,id)=>db.prepare('INSERT INTO events VALUES(?,?,?)').run(new Date().toISOString(),name,id)
  function get(id){
    const a=db.prepare('SELECT * FROM attempts WHERE id=?').get(String(id))
    requireThat(a,'Select an existing draft.',404)
    const confirmation=db.prepare('SELECT stamp FROM confirmations WHERE attempt=?').get(id)
    const run=db.prepare('SELECT report FROM runs WHERE attempt=? ORDER BY rowid DESC LIMIT 1').get(id)
    return {...a,problem:JSON.parse(a.problem),guidance:JSON.parse(a.guidance),
      confirmed:confirmation?.stamp||null,run:run?JSON.parse(run.report):null}
  }
  function save(problem,code,source='Manual',guidance=null,previous='',parent=null){
    const identity=hash(JSON.stringify([problem.id,code,source,guidance,previous,parent?.id]))
    const existing=db.prepare('SELECT id FROM attempts WHERE identity=?').get(identity)
    if(existing)return get(existing.id)
    const id=randomUUID(),stamp=new Date().toISOString()
    return transaction(()=>{
      if(source==='Repair')requireThat(db.prepare("SELECT count(*) n FROM attempts WHERE root=? AND source='Repair'").get(parent.root).n<2,'Two repairs already used.')
      db.prepare('INSERT INTO attempts VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(
        id,identity,parent?.root||id,(parent?.depth||0)+Number(source==='Repair'),stamp,
        JSON.stringify(problem),code,hash(code),source,JSON.stringify(guidance),previous)
      event('Saved '+source,id)
      return get(id)
    })
  }
  function verify(id,report){
    return transaction(()=>{
      db.prepare('INSERT INTO runs VALUES(?,?,?)').run(randomUUID(),id,JSON.stringify(report))
      event(report.verdict,id)
      return get(id)
    })
  }
  function confirm(id){
    return transaction(()=>{
      if(db.prepare('INSERT OR IGNORE INTO confirmations VALUES(?,?)').run(id,new Date().toISOString()).changes)event('User-confirmed',id)
      return get(id)
    })
  }
  function list(q='',before=Number.MAX_SAFE_INTEGER){
    return db.prepare(`SELECT a.rowid cursor,a.id,a.stamp,a.source,json_extract(a.problem,'$.title') title,
     json_extract(a.problem,'$.difficulty') difficulty,c.stamp confirmed,
     (SELECT json_extract(report,'$.verdict') FROM runs WHERE attempt=a.id ORDER BY rowid DESC LIMIT 1) verdict
     FROM attempts a LEFT JOIN confirmations c ON a.id=c.attempt
     WHERE a.rowid<? AND instr(lower(json_extract(a.problem,'$.title')),lower(?))>0
     ORDER BY a.rowid DESC LIMIT 50`).all(before,String(q).slice(0,100))
  }
  function stats(){
    return db.prepare(`SELECT count(*) drafts, count(c.attempt) confirmed, 0 platform,
      count(CASE WHEN (SELECT json_extract(report,'$.verdict') FROM runs WHERE attempt=a.id ORDER BY rowid DESC LIMIT 1)='passed' THEN 1 END) passed
      FROM attempts a LEFT JOIN confirmations c ON c.attempt=a.id`).get()
  }
  function remove(id){
    requireThat(!db.prepare("SELECT 1 FROM jobs WHERE attempt=? AND state='Syncing'").get(id),'Wait for active sync to finish.')
    db.prepare('DELETE FROM attempts WHERE id=?').run(id)
  }
  function exportOne(id){
    return {attempt:get(id),events:db.prepare('SELECT * FROM events WHERE attempt=? ORDER BY rowid DESC LIMIT 500').all(id),
      runs:db.prepare('SELECT report FROM runs WHERE attempt=? ORDER BY rowid DESC LIMIT 50').all(id).map(x=>JSON.parse(x.report))}
  }
  return {db,transaction,event,get,save,verify,confirm,list,stats,remove,exportOne}
}
