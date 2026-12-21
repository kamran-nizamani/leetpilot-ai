import {test} from 'node:test'
import assert from 'node:assert/strict'
import {catalog,plan} from '../extension/catalog.js'

// Independent approaches to the original exercises. No user code runs in this suite.
const solutions={
  peak_window(nums,k){
    let total=0,best=-Infinity
    for(const [i,n] of nums.entries()){
      total+=n
      if(i>=k)total-=nums[i-k]
      if(i>=k-1)best=Math.max(best,total)
    }
    return best
  },
  signal_streak(bits){
    let best=0,n=0
    for(const b of bits){n=b?n+1:0;best=Math.max(best,n)}
    return best
  },
  quiet_letter(word){
    const counts=new Map()
    for(const letter of word)counts.set(letter,1+(counts.get(letter)||0))
    return [...word].findIndex(c=>counts.get(c)===1)
  },
  dock_gates(word){
    const stack=[]
    for(const c of word){
      if(c==='['||c==='(')stack.push(c)
      else if(stack.pop()!==(c===']'?'[':'('))return false
    }
    return !stack.length
  },
  best_climb(h){
    let lowest=Infinity,gain=0
    for(const v of h){lowest=Math.min(lowest,v);gain=Math.max(gain,v-lowest)}
    return gain
  },
  insert_slot(items,t){
    let l=0,r=items.length
    while(l<r){
      const mid=Math.floor((l+r)/2)
      if(items[mid]<t)l=mid+1
      else r=mid
    }
    return l
  },
  twin_totals(x,k){
    let i=0,j=x.length-1,result=0
    while(i<j){
      const total=x[i]+x[j]
      if(total===k)result++
      if(total<=k)i++
      if(total>=k)j--
    }
    return result
  },
  parcel_kinds:x=>new Set(x).size,
  step_routes(n){
    let a=1,b=1
    for(let i=0;i<n;i++)[a,b]=[b,a+b]
    return a
  },
  island_count(grid){
    const visited=new Set()
    function visit(r,c){
      if(!grid[r]?.[c]||visited.has(r+','+c))return 0
      visited.add(r+','+c)
      visit(r+1,c);visit(r-1,c);visit(r,c+1);visit(r,c-1)
      return 1
    }
    let result=0
    grid.forEach((row,r)=>row.forEach((_,c)=>{result+=visit(r,c)}))
    return result
  }
}
for(const p of catalog)test('independent algorithm and negative control · '+p.id,()=>{
  const cases=plan(p)
  assert.equal(cases.length,7)
  for(const c of cases){
    const actual=solutions[p.id](...c.args)
    assert.deepEqual(actual,c.expected)
    assert.notDeepEqual(typeof actual==='boolean'?!actual:actual+1,c.expected)
  }
})
