// Original exercises. These oracles inspect exercise data only, never submitted code.
const rows = [
  ['peak_window','Peak Window','Sliding window','nums, k',
    'Find the largest sum of any k consecutive numbers in nums. Return the sum, even if every number is negative.',
    '1 ≤ k ≤ len(nums) ≤ 10,000 · −1,000 ≤ nums[i] ≤ 1,000',
    [[[2,1,5,4,3,2],3],[[-5,-2,-7],2],[[7],1]],
    ['What changes when the window moves one position to the right?', 'Subtract the outgoing value and add the incoming value. Start with the first full window.', 'Keep the largest sum seen so far. A zero starting value fails on negative inputs. Aim for O(n) time.']],
  ['signal_streak','Signal Streak','Arrays','bits',
    'Count the longest uninterrupted run of ones in the signal. Return zero for an empty signal.',
    '0 ≤ len(bits) ≤ 10,000 · each value is 0 or 1',
    [[[1,1,0,1,1,1]],[[0,0]],[[]]],
    ['What breaks a streak?', 'Reset your running length whenever you see zero.', 'Update the best length after every one. One scan is enough.']],
  ['quiet_letter','Quiet Letter','Hash map','text',
    'Return the zero-based position of the first letter appearing exactly once. Return −1 if no letter qualifies.',
    '0 ≤ len(text) ≤ 5,000 · lowercase ASCII letters',
    [['aabcc'],['abb'],['']],
    ['Which information is missing on the first encounter?', 'Count every letter before looking for a unique one.', 'Scan in original order using the counts. Two passes take O(n) time.']],
  ['dock_gates','Dock Gates','Stack','gates',
    'A gate opens with ( or [ and must close in reverse order with its matching symbol. Return whether the log is valid.',
    '0 ≤ len(gates) ≤ 1,000 · symbols ()[] only',
    [['([])'],['([)]'],['']],
    ['Which opening needs to close first?', 'Keep unmatched openings on a stack.', 'Reject a mismatch or underflow immediately and require an empty stack at the end.']],
  ['best_climb','Best Climb','Greedy','heights',
    'Pick an earlier and a later reading. Return the greatest increase from the earlier to the later reading, or zero if none.',
    '0 ≤ len(heights) ≤ 1,000 · integer readings',
    [[[4,1,6,7]],[[8,3,1]],[[]]],
    ['Fix the later reading. Which earlier reading is best?', 'Carry the lowest earlier value while moving forward.', 'Compare each possible gain against the best so far. Use O(1) extra space.']],
  ['insert_slot','Insert Slot','Binary search','items, target',
    'Find the first position where target can be inserted without disturbing ascending order. Insert before equal values.',
    '0 ≤ len(items) ≤ 10,000 · sorted integers',
    [[[1,2,4,6],5],[[2,2,3],2],[[],7]],
    ['The answer may be past the last item.', 'Use a half-open search interval from 0 to the length.', 'Discard the left half only if the middle value is strictly less than target.']],
  ['twin_totals','Twin Totals','Two pointers','values, goal',
    'Count index pairs i < j whose values add up to goal. Values are distinct and sorted.',
    '0 ≤ len(values) ≤ 1,000 · strictly increasing integers',
    [[[1,2,3,4],5],[[-2,2],0],[[],1]],
    ['Compare the smallest and largest remaining values.', 'When the sum is too small, move the left pointer.', 'For a match, move both pointers. Distinct values make this safe.']],
  ['parcel_kinds','Parcel Kinds','Sets','labels',
    'Return the number of distinct integer labels in a batch of parcels.',
    '0 ≤ len(labels) ≤ 10,000 · integer labels',
    [[[7,7,1,6,3]],[[9,9]],[[]]],
    ['Repeated labels should have no effect.', 'Which collection stores each value only once?', 'Insert each label into a set and return its size.']],
  ['step_routes','Step Routes','Dynamic programming','steps',
    'Count the different ways to reach exactly steps using jumps of one or two. Staying at step zero counts as one route.',
    '0 ≤ steps ≤ 18 · integer',
    [[4],[0],[2]],
    ['Look at the last jump of a route.', 'A route comes from one or two steps back.', 'Start with one route each for 0 and 1. Retain just the two latest counts.']],
  ['island_count','Island Count','Graph traversal','grid',
    'Count groups of ones connected horizontally or vertically in a rectangular grid of zeroes and ones. Diagonals do not connect.',
    '1 to 20 rows and columns · binary cells',
    [[[[1,0,1],[1,0,0],[0,1,0]]],[[[0]]],[[[1,1]]]],
    ['Each unseen land cell begins a new group.', 'Visit its four neighboring land cells and mark each visited cell.', 'Use a queue or stack to finish one component before looking for another.']]
]
const sum = xs => xs.reduce((a,b)=>a+b,0)
function components(grid) {
  const groups = new Map()
  let count=0
  for(const [r,row] of grid.entries()) for(const [c,v] of row.entries()){
    if(!v) continue
    const up=groups.get([r-1,c].join()), left=groups.get([r,c-1].join())
    if(up && left && up!==left) for(const [key,label] of groups) if(label===left) groups.set(key,up)
    groups.set([r,c].join(), up || left || ++count)
  }
  return new Set(groups.values()).size
}
const oracles={
  peak_window:(x,k)=>Math.max(...x.slice(k-1).map((_,i)=>sum(x.slice(i,i+k)))),
  signal_streak:x=>Math.max(...x.join('').split('0').map(s=>s.length)),
  quiet_letter:s=>[...s].findIndex(x=>s.indexOf(x)===s.lastIndexOf(x)),
  dock_gates:s=>{while(/\(\)|\[\]/.test(s)) s=s.replace(/\(\)|\[\]/g,'');return !s},
  best_climb:x=>Math.max(0,...x.map((h,i)=>h-Math.min(...x.slice(0,i+1)))),
  insert_slot:(x,t)=>x.filter(n=>n<t).length,
  twin_totals:(x,g)=>sum(x.map((n,i)=>x.slice(i+1).filter(m=>m+n===g).length)),
  parcel_kinds:x=>x.filter((n,i)=>x.indexOf(n)===i).length,
  step_routes:n=>n<2 ? 1 : oracles.step_routes(n-1)+oracles.step_routes(n-2),
  island_count:components
}
export const oracle=(id,args)=>oracles[id](...args)
export const catalog=rows.map(([id,title,tag,params,statement,constraints,examples,hints],i)=>({
  id,title,tag,signature:id+'('+params+')',statement,constraints,hints,
  difficulty:[3,6,9].includes(i)?'Medium':'Easy',
  cases:examples.map(args=>({args,expected:oracle(id,args)}))
}))

export function plan(p){
  const index=catalog.findIndex(x=>x.id===p.id)
  if(index<0) return p.cases.map(c=>({...c,source:'Provided'}))
  let seed=1729
  const pick=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n}
  const extra=Array.from({length:4},()=>{
    const x=Array.from({length:pick(8)+2},()=>pick(15)-7)
    const sorted=[...x].sort((a,b)=>a-b)
    const args=[
      [x,pick(x.length)+1],[x.map(v=>Math.abs(v)%2)],
      [x.map(()=> 'abc'[pick(3)]).join('')],[x.map(()=> '()[]'[pick(4)]).join('')],
      [x],[sorted,pick(9)],[Array.from(new Set(sorted)),pick(10)-5],[x],[pick(12)],
      [x.map(()=>[pick(2),pick(2),pick(2)])]
    ][index]
    return {args,expected:oracle(p.id,args),source:'Seed 1729'}
  })
  return [...p.cases.map(c=>({...c,source:'Example'})), ...extra]
}
