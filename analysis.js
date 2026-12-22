'use strict';

function performanceStats(){
    const {answered,correct,accuracy}=score(run);
    const wrong=answered-correct;
    const penalty=deck.paper?wrong/4:0;
    const times=new Map();
    for(const {id,ms} of run.visits)times.set(id,(times.get(id)||0)+ms);
    const spent=[...times.values()].reduce((sum,v)=>sum+v,0);
    return {answered,correct,wrong,penalty,marks:correct-penalty,accuracy:answered?accuracy+'%':'—',
        skipped:questions.length-answered,times,spent};
}

function visitTimeline({spent,times}){
    if(!times.size)return '<section class="box"><h2>Attempt timeline</h2><p>No visit times were saved for this attempt. All answers are available below.</p></section>';
    const seen=new Set();
    let offset=0;
    const blocks=run.visits.map(v=>{
        const repeat=seen.has(v.id);
        seen.add(v.id);
        const label=(repeat?'↩ ':'')+'Q'+number(v.id);
        const description=label+' · '+clock(offset)+' – '+clock(offset+v.ms)+' · '+(v.answer?'Selected '+v.answer:'No selection recorded');
        offset+=v.ms;
        return `<button class="visit-block ${state(v.id)}" style="flex-grow:${spent?v.ms:1}" data-action="jump" data-value="${questions.indexOf(v.id)}" title="${esc(description)}" aria-label="${esc(description)}">
            <span>${label}<br>${clock(v.ms)}</span></button>`;
    }).join('');
    const peak=[...times].sort((a,b)=>b[1]-a[1])[0];
    const count=run.visits.filter(v=>v.id===peak[0]).length;
    return `<section class="box journey"><h2>Your attempt, minute by minute</h2>
        <p><b>${clock(spent)}</b> recorded · ${times.size} of ${questions.length} questions timed · Longest <b>${clock(peak[1])} on Q${number(peak[0])}</b> across ${count} visit${count===1?'':'s'}</p>
        <div class="filters"><b class="good">Correct</b><b class="bad">Incorrect</b><b class="blank">Skipped</b> ↩ Revisited</div>
        <div class="visit-track">${blocks}</div>
        <div class="axis">${[0,1,2,3,4].map(i=>'<span>'+clock(spent*i/4)+'</span>').join('')}</div>
        <div class="visit-hint">Select a visit to review the question. Colors show the final outcome.</div></section>`;
}

function results(){
    view='results';
    const stats=performanceStats();
    const {answered,correct,wrong,accuracy,marks,skipped}=stats;
    const total=questions.length;
    root.innerHTML=header(btn('← Library','home')+`<b>${esc(deck.title)} · ${mode} review</b>`)+`
    <section class="box report">
        <div><small>Overall result</small><h1>${answered} of ${total} attempted</h1>
        <div class="filters">${btn('See explanations →','review','','red')}${btn('Retake','retake')}</div></div>
        <button class="analysis-link" data-action="analysis"><strong>View full analysis ↗</strong>
            <span>${answered}<small>Attempted</small></span><span>${accuracy}<small>Accuracy</small></span><span>${marks}<small>Marks</small></span></button>
        <div class="report-bottom">
        <div class="gauge" style="--arc:${Math.max(0,marks)*270/total}deg"><div><small>Score</small><strong>${marks}</strong> / ${total}</div></div>
        <div class="score-strip">${[['Correct',correct,'good'],['Incorrect',wrong,'bad'],['Skipped',skipped,'blank']].map(([name,n,cls])=>
            btn(`<strong>${n}</strong> ${name} ↘`,'focus',name,cls,n===0)).join('')}</div></div>
        <div class="rule">Study score · +1 correct · ${deck.paper?'−0.25':'0'} incorrect · 0 skipped</div>
    </section>${visitTimeline(stats)}${timeChart()}`;
    scrollTo(0,0);
}

function analysisChart(tab){
    const buckets=Array(10).fill(0);
    let label,unit,highlight=-1;
    if(tab==='Accuracy history'){
        const decks=deck.paper?(deck.range?caselets:pyqs):deck.kind?drillSets:[...vocab,quick];
        for(const d of decks){
            const a=attempts[keyFor(d)];
            if(!a?.finished)continue;
            const result=score(a);
            if(!result.answered)continue;
            const bin=Math.min(9,Math.floor(result.accuracy/10));
            buckets[bin]++;
            if(a===run)highlight=bin;
        }
        unit='attempts';
        label='Accuracy across your saved '+esc(mode.toLowerCase())+' attempts · one result per set with answers';
    }else{
        const {times}=performanceStats();
        const step=Math.max(5,Math.ceil(Math.max(0,...times.values())/50000)*5);
        for(const ms of times.values())buckets[Math.min(9,Math.floor(ms/(step*1000)))]++;
        unit='questions';
        label='Time per question · '+times.size+' timed questions · '+step+'-second intervals';
        if(!times.size)return '<p>No timing data for this attempt.</p>';
        return histogram(buckets,label,unit,highlight,step);
    }
    return histogram(buckets,label,unit,highlight,10);
}
function histogram(buckets,label,unit,highlight,step){
    const max=Math.max(1,...buckets);
    const percentage=unit==='attempts';
    return `<p>${label}</p><div class="histogram">${buckets.map((n,i)=>{
        const range=i*step+'–'+((i+1)*step-(i===9?0:1))+(percentage?'%':'s');
        const hint=range+' · '+n+' '+unit+(i===highlight?' · Current attempt':'');
        return `<div tabindex="0" class="bin ${i===highlight?'here':''}" title="${hint}" aria-label="${hint}">
            <div style="height:${100*n/max}%"><b>${n}</b></div><span>${range}</span></div>`;
    }).join('')}</div>${highlight>=0?'<b>★ Yellow marks this attempt’s accuracy range</b>':''}`;
}

function fullAnalysis(){
    view='analysis';
    const s=performanceStats();
    const metrics=[['Study score',s.marks+' / '+questions.length],['Correct / attempted',s.correct+' / '+s.answered],['Accuracy',s.accuracy],
        ['Incorrect',s.wrong],['Marks lost',s.penalty?'−'+s.penalty:0],['Skipped',s.skipped],['Avg. timed question',s.times.size?clock(s.spent/s.times.size):'—']];
    const groups=deck.paper?deck.paper.cases.map(c=>({title:c.title,ids:questions.filter(id=>c.nums.includes(+id))})):
        [...new Set(questions.map(k=>deck.kind?'Drill':D.cats[D.words[k].c]))].map(title=>({title,ids:questions.filter(k=>deck.kind||D.cats[D.words[k].c]===title)}));
    const tab=s.times.size?'Pace distribution':'Accuracy history';
    root.innerHTML=header(btn('← Results','results')+`<b>${esc(deck.title)} · Full analysis</b>`)+`
    <section class="box"><h1>Full analysis</h1>
    <div class="metrics">${metrics.map(([name,n])=>`<div><small>${name}</small><strong>${n}</strong></div>`).join('')}</div>
    <div class="filters">${segment(['Pace distribution','Accuracy history'],tab,'chart')}</div>
    <div id="distribution">${analysisChart(tab)}</div></section>
    <section class="box"><h2>${deck.paper?'Caselet':'Topic'} performance</h2><p>Select a group to review its first missed question or start at the beginning.</p>
    <div class="group-list">${groups.filter(g=>g.ids.length).map(({title,ids})=>{
        const correct=ids.filter(k=>state(k)==='good').length;
        const wrong=ids.filter(k=>state(k)==='bad').length;
        const timedIds=ids.filter(k=>s.times.has(k));
        const time=timedIds.reduce((n,k)=>n+s.times.get(k),0);
        const first=ids.find(k=>state(k)!=='good')??ids[0];
        return btn(`<strong>${esc(title)}</strong><span>${correct} correct · ${wrong} wrong · ${ids.length-correct-wrong} skipped</span>
            <span>${timedIds.length?clock(time)+' recorded':'No timing'} ↗</span>`,'jump',questions.indexOf(first),'group-link');
    }).join('')}</div></section>${timeChart()}`;
    scrollTo(0,0);
}
