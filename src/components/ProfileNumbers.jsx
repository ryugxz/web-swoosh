import {metric,rate} from '../services/playerSeasonStats.mjs'
function total(rows,key){
 const {total,count}=metric(rows,key)
 return count?<>{total}{count<rows.length&&<span className="pc-coverage">{count}/{rows.length} matches</span>}</>:'—'
}
function accuracy(rows,made,attempts){
 const {percent:n,count}=rate(rows,made,attempts)
 return n==null?'—':<>{n}%{count<rows.length&&<span className="pc-coverage">{count}/{rows.length} matches</span>}</>
}
export function Totals({games}){
 return <div className="pc-totals"><div><strong>{games.length}</strong>Appearances</div><div><strong>{total(games,'goals')}</strong>Goals</div></div>
}
export function ScoreSummary({label,rows}){
 return <div className="pc-summary"><h2>Player <br/>statistics<em>{label}</em></h2>
 {['Goals','Appearances','Assists'].map((title,i)=><div key={title}><small>{title}</small><strong>{i===1?rows.length:total(rows,title.toLowerCase())}</strong></div>)}</div>
}
export function Groups({rows}){
 const groups={
 Attack:{Goals:total(rows,'goals'),Shots:total(rows,'shots'),Assists:total(rows,'assists'),'Shot conversion':accuracy(rows,'goals','shots')},
 Defence:{Tackles:total(rows,'tackles'),'Tackles won':total(rows,'won'),'Tackle success':accuracy(rows,'won','tackles')},
 Passing:{Attempts:total(rows,'passes'),Completed:total(rows,'completed'),Accuracy:accuracy(rows,'completed','passes')},
 Results:{Wins:rows.filter(r=>r.result==='W').length,Draws:rows.filter(r=>r.result==='D').length,Losses:rows.filter(r=>r.result==='L').length,'Avg. rating':metric(rows,'rating').average??'—'}}
 return <div className="pc-groups">{Object.entries(groups).map(([group,values])=><div key={group}><h3>{group}</h3><dl>{Object.entries(values).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></div>)}</div>
}
