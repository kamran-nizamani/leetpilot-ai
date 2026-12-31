import {Fault,requireThat,hash} from './domain.js'
import {preview} from './github.js'

export function outbox(store){
  const {db,transaction,event}=store
  db.exec("CREATE TABLE IF NOT EXISTS payloads(id TEXT PRIMARY KEY REFERENCES jobs(id) ON DELETE CASCADE, payload TEXT)")
  const list=()=>db.prepare('SELECT * FROM jobs ORDER BY rowid DESC LIMIT 50').all()
  function enqueue(id,repo,branch,digest){
    const record=store.get(id)
    const p=preview(record,repo,branch)
    requireThat(record.confirmed&&p.digest===digest,'Confirm acceptance and review an up-to-date preview.')
    return transaction(()=>{
      const result=db.prepare("INSERT OR IGNORE INTO jobs(id,attempt,repo,branch,state) VALUES(?,?,?,?,'Queued')").run(p.key,id,repo,branch)
      const serialized=JSON.stringify(p)
      if(result.changes){
        db.prepare('INSERT INTO payloads VALUES(?,?)').run(p.key,serialized)
        event('Queued',id)
      }else{
        // The directory and queue key intentionally identify the code, not
        // mutable verification/provenance metadata. A new approval may not
        // silently reuse a job containing a different immutable payload.
        const existing=db.prepare('SELECT payload FROM payloads WHERE id=?').get(p.key)
        // Old queued payloads stored a files-only digest. Only preserve
        // their exact immutable contents after a fresh destination-bound
        // approval; never accept the old digest as a new approval.
        const legacy=JSON.stringify({...p,digest:hash(JSON.stringify(p.files))})
        requireThat(existing?.payload===serialized||existing?.payload===legacy,
          'An existing upload has different approved files. Review the original job or select a different branch.',409)
      }
      return list()
    })
  }
  function change(key,action){
    const j=db.prepare('SELECT * FROM jobs WHERE id=?').get(key)
    requireThat(j&&!['Synced','Syncing'].includes(j.state),'Job cannot be changed.')
    const retry=action==='retry'
    requireThat(!retry||j.due<=Date.now(),'Wait until the retry window.')
    db.prepare("UPDATE jobs SET state=?,tries=0,error=NULL WHERE id=?").run(retry?'Queued':'Cancelled',key)
    event(retry?'Queued':'Cancelled',j.attempt)
    return list()
  }
  let active=false
  async function tick(adapter){
    if(active||!adapter)return
    const job=db.prepare("SELECT * FROM jobs WHERE state='Queued' AND due<=? ORDER BY rowid LIMIT 1").get(Date.now())
    if(!job)return
    active=true
    try{
      db.prepare("UPDATE jobs SET state='Syncing',tries=tries+1 WHERE id=?").run(job.id)
      const p=JSON.parse(db.prepare('SELECT payload FROM payloads WHERE id=?').get(job.id).payload)
      const link=await adapter.sync(p)
      db.prepare("UPDATE jobs SET state='Synced',link=?,error=NULL WHERE id=?").run(link,job.id)
      event('Synced',job.attempt)
    }catch(e){
      const conflict=[401,403,404,409,422].includes(e.status)
      const state=conflict?'Needs review':job.tries>=4?'Failed':'Queued'
      const due=conflict?0:Math.max(e.next||0,Date.now()+Math.ceil(Math.random()*5000*2**job.tries))
      db.prepare('UPDATE jobs SET state=?,error=?,due=? WHERE id=?').run(state,
        e instanceof Fault?e.message:'GitHub connection failed.',due,job.id)
      event(state,job.attempt)
    }finally{active=false}
  }
  return {enqueue,list,change,tick,busy:()=>active}
}
