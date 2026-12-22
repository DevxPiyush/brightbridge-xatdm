'use strict';
const root = document.querySelector('#study');
const papers = window.BB_PYQ_TEXT_DATA;
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => '&#'+c.charCodeAt(0)+';');
const read = key => { try { return JSON.parse(localStorage.getItem(key)) || {} } catch { return {} } };
function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)) }
    catch { document.getElementById('warning')?.remove(); document.body.insertAdjacentHTML('afterbegin','<div id="warning">Storage unavailable. Progress will only last this session.</div>') }
}
const profileKey = 'brightbridge-xat-v1';
const profile = read(profileKey);
const known = profile.known ||= {};
const historyKey = 'brightbridge-study-v1';
const attempts = read(historyKey);
const old = read('brightbridge-actual-pyq-v1');
const pyqs = Object.keys(papers).reverse().map(year => ({
    id:year, title:'XAT '+year+' · DM', paper:papers[year],
    items:Object.keys(papers[year].keys), minutes:50
}));
// Earlier full-paper mocks used 40 minutes and had no duration field.
for(const paper of pyqs){
    const active=attempts[paper.id+'-Mock'];
    if(active?.deadline && !active.finished && !active.minutes){
        active.deadline+=(paper.minutes-40)*60000;
        active.minutes=paper.minutes;
        write(historyKey,attempts);
    }
}
const vocab = D.cats.map((title,i) => {
    const items = D.words.filter(w=>w.c===i).map(w=>w.id);
    return {id:'v'+i,title,items,minutes:Math.ceil(items.length/2)};
});
let subject = 'PYQs', mode = 'Practice', filter = 'All', search = '';
let deck, run, questions, index, visit, view, explanation = false;
const keyFor = d => d.id+'-'+mode;
const clock = ms => Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0');
const btn = (label, action, value='', cls='', disabled=false) =>
    `<button type="button" class="${cls}" data-action="${action}" data-value="${esc(value)}" ${disabled?'disabled':''}>${label}</button>`;
const segment = (values,current,action) => `<div class="tabs">${values.map(v=>btn(v,action,v,v===current?'red':'')).join('')}</div>`;
function header(extra='') {
    return `<header><button class="brand" data-action="home"><span>↗</span> BrightBridge</button>
        ${extra}<div class="push"></div><a href="classic.html">Game room</a>${themePicker()}</header>`;
}
function status(d) {
    if(mode==="Learn"){const n=d.items.filter(k=>known[k]).length;return n===d.items.length?"Completed":n?"In progress":"New"}
    const a = attempts[keyFor(d)];
    if (a?.finished || (a?.deadline && a.deadline<=Date.now())) return 'Completed';
    if (a || (d.paper && Object.keys(old[d.id+'-'+(mode==='Mock'?'exam':'practice')]?.picks||{}).length)) return 'In progress';
    return 'New';
}
function library() {
    view='library';
    const words=subject==='Vocab', decks=words?vocab:pyqs;
    root.innerHTML=header(segment(['PYQs','Vocab'],subject,'subject'))+`
    <section class="intro box"><div class="badge">${words?'Aa':'DM'}</div><div>
    <h1>${words?'Vocabulary':'XAT Decision Making'}</h1>
    ${words?D.words.length+' words across '+decks.length+' topics · '+D.words.filter(w=>known[w.id]).length+' learned':
    decks.length+' past papers · '+decks.reduce((n,d)=>n+d.items.length,0)+' questions with answer keys'}</div>
    <div class="push"></div>${segment(words?['Learn','Practice','Mock']:['Practice','Mock'],mode,'mode')}</section>
    <section class="box library"><div class="filters">${['All','New','In progress','Completed'].map(f=>
    btn(`<strong>${decks.filter(d=>f==='All'||status(d)===f).length}</strong> ${f}`,'filter',f,filter===f?'red':'')).join('')}
    <div class="push"></div><input type="search" placeholder="${words?'Search words or topics':'Search by year'}" aria-label="Search library" value="${esc(search)}"></div>
    ${mode==='Mock'?'<p>Once started, the timer continues even if you leave. Answers lock when time runs out.</p>':''}
    <div id="cards"></div></section>`;
    cards();
    scrollTo(0,0);
}
function cards() {
    const q=search.toLowerCase().trim(), learn=mode==='Learn';
    const matches=(subject==='Vocab'?vocab:pyqs).filter(d=>
        (filter==='All'||status(d)===filter) && (d.title.toLowerCase().includes(q)||(!d.paper&&d.items.some(id=>D.words[id].w.toLowerCase().includes(q)))));
    document.querySelector('#cards').innerHTML=matches.map(d=>{
        const state=status(d), a=attempts[keyFor(d)];
        const count=d.items.filter(id=>known[id]).length;
        return `<article><h3>${esc(d.title)}</h3>
        ${row(learn?'Learned':'Time',learn?count+' / '+d.items.length:mode==='Mock'?d.minutes+' min':'Untimed')}
        ${row(learn?'Words':'Questions',d.items.length)}
        ${d.paper?row('Caselets',d.paper.cases.length):''}
        ${a&&!learn?row(a.finished?'Correct':'Answered',a.finished?score(a).correct:Object.keys(a.picks).length):''}
        <div class="push"></div>${btn(learn?'Study words →':state==='Completed'?'View results →':state==='New'?'▶ Start':'Resume →','open',d.id,'red')}</article>`;
    }).join('')||'<p>No matches. Try another search or filter.</p>';
}
function row(label,value){return `<div class="row"><span>${label}</span><b>${value}</b></div>`}
function learn() {
    view='learn';
    root.innerHTML=header(btn('← Vocab','home'))+`<section class="box"><h1>${esc(deck.title)}</h1>
    <div class="filters"><input type="search" aria-label="Find word" placeholder="Find a word" value="${esc(search)}">
    <b id="count"></b><div class="push"></div>${btn('Practice topic →','quiz','','red')}</div><div id="cards"></div></section>`;
    wordCards();
}
function wordCards(){
    const items=deck.items.map(id=>D.words[id]);
    document.querySelector('#count').textContent=items.filter(w=>known[w.id]).length+' / '+items.length+' learned';
    document.querySelector('#cards').innerHTML=items.filter(w=>w.w.toLowerCase().includes(search.toLowerCase())).map(w=>
        `<article><small>${esc(w.sub)}</small><h3>${esc(w.w)}</h3><p>${esc(w.m)}</p><div class="push"></div>
        ${btn(known[w.id]?'✓ Learned':'Mark learned','known',w.id,known[w.id]?'good':'')}</article>`).join('')||'No matching words.';
}
function shuffle(arr) {
    for(let i=arr.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]]}
    return arr;
}
function start(fresh=false) {
    if(mode==='Learn'){
        if(deck.title.toLowerCase().includes(search.toLowerCase())) search='';
        learn();scrollTo(0,0);return;
    }
    run=attempts[keyFor(deck)];
    if(!run||fresh){
        const prev=(!fresh&&old[deck.id+'-'+(mode==='Mock'?'exam':'practice')])||{};
        const picks={...prev.picks};
        const order=deck.paper?deck.items:shuffle([...deck.items]);
        const choices={}, keys={};
        for(const id of order){
            if(deck.paper){keys[id]=deck.paper.keys[id];continue}
            const wrong=shuffle(deck.items.filter(k=>D.words[k].m!==D.words[id].m)).slice(0,3);
            choices[id]=shuffle([...wrong,id]);
            keys[id]='ABCD'[choices[id].indexOf(id)];
        }
        run=attempts[keyFor(deck)]={order,choices,keys,picks,checked:{...prev.checked},flags:{},visits:[],finished:!!prev.finished,index:0};
        if(mode==='Mock'){run.minutes=deck.minutes;run.deadline=Date.now()+run.minutes*60000;}
    }
    questions=run.order;
    index=run.index;
    if(run.finished)results();
    else if(expired())finish();
    else enter(index);
}
const saveRun=()=>write(historyKey,attempts);
const expired=()=>mode==='Mock'&&!run.finished&&Date.now()>=run.deadline;
const elapsed=v=>v.ms+(visit===v?Math.max(0,Math.min(Date.now(),run.deadline||Infinity)-v.start):0);
function leave(){
    if(!visit)return;
    visit.ms=elapsed(visit);
    visit.answer=run.picks[visit.id];
    visit.flag=run.flags[visit.id];
    visit=null;saveRun();
}
function enter(i){
    leave();
    index=i;view='question';explanation=false;
    if(!run.finished){
        run.index=i;
        visit={id:questions[i],start:Date.now(),ms:0};
        run.visits.push(visit);saveRun();
    }
    question(true);scrollTo(0,0);
}
function score(a){
    const answered=a.order.filter(k=>a.picks[k]);
    const correct=answered.filter(k=>a.picks[k]===a.keys[k]).length;
    return {answered:answered.length,correct,accuracy:answered.length?Math.round(100*correct/answered.length):0};
}
function finish(){leave();run.finished=true;saveRun();results()}
function state(id){
    if(!run.picks[id])return run.visits.some(v=>v.id===id)?'blank':'unseen';
    if(!run.finished&&!run.checked[id])return 'picked';
    return run.picks[id]===run.keys[id]?'good':'bad';
}
function results(){
    view='results';
    const {answered,correct,accuracy}=score(run), total=questions.length;
    const spent=run.visits.reduce((n,v)=>n+v.ms,0);
    const ring=(label,text,p)=>`<div class="ring" style="--fill:${p*3}deg"><div><small>${label}</small>${text}</div></div>`;
    root.innerHTML=header(btn('← Library','home')+`<b>${esc(deck.title)} · ${mode} review</b>`)+`
    <section class="box result"><small>Overall result</small><h1>${answered} of ${total} attempted</h1>
    <p>${correct} correct · ${answered-correct} incorrect · ${total-answered} skipped</p>
    <div class="filters">${btn('See explanations →','review','','red')}${btn('Retake','retake')}</div>
    <div class="summary">${ring('Correct',correct+' / '+total,100*correct/total)}${ring('Accuracy',answered?accuracy+'%':'—',accuracy)}
    ${btn('View full analysis →','jump',0,'red')}</div></section>
    <section class="box"><h2>Your attempt, minute by minute</h2>
    <p>${clock(spent)} recorded · ${new Set(run.visits.map(v=>v.id)).size} of ${total} opened</p>
    <div class="filters"><b class="good">Correct</b><b class="bad">Incorrect</b><b class="blank">Skipped</b></div>
    <div class="timeline">${run.visits.map(v=>`<button class="${state(v.id)}" style="flex-grow:${v.ms}" data-action="jump" data-value="${questions.indexOf(v.id)}">Q${number(v.id)}<br>${clock(v.ms)}</button>`).join('')||'No timing data for this attempt.'}</div>
    <p>Each block represents a visit, colored by the final answer. Select a block to review it.</p></section>`;
    scrollTo(0,0);
}
function number(id){return deck.paper?id:questions.indexOf(id)+1}
function tables(list=[]){
    return list.map(t=>`<div class="scroll"><table><caption>${esc(t.caption)}</caption>${t.rows.map(r=>'<tr>'+r.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')}</table></div>`).join('');
}
function question(newVisit=false){
    const id=questions[index], p=deck.paper, w=D.words[id];
    const openContext=root.querySelector(".context")?.open??true;
    const c=p?.cases.find(c=>c.nums.some(n=>String(n)===id));
    const q=p?p.questions[id]:{
        prompt:'Which definition matches “'+w.w+'”?',
        options:Object.fromEntries(run.choices[id].map((k,i)=>['ABCD'[i],D.words[k].m])),
        explanation:w.w+' — '+w.m
    };
    const selected=run.picks[id], key=run.keys[id], locked=run.finished||run.checked[id];
    const visits=run.visits.filter(v=>v.id===id);
    const palette=questions.map((k,i)=>btn(number(k),'jump',i,state(k)+(i===index?' current':'')+(run.flags[k]?' flagged':''))).join('');
    const states={good:'Correct',bad:'Incorrect',blank:'Skipped',unseen:'Unopened',picked:'Answered'};
    root.innerHTML=header(btn(run.finished?'← Results':'← Library',run.finished?'results':'home')+
        `<b>${esc(deck.title)} · ${mode}</b>`+(mode==='Mock'&&!run.finished?'<strong id="timer"></strong>':''))+`
    <section class="box exam"><div class="content">
    <div class="filters"><a class="mobile" href="#palette">Palette ↓</a><h2>Question ${number(id)}</h2>
    ${locked?`<b class="${state(id)}">${states[state(id)]}</b>`:''}
    ${run.finished?(run.flags[id]?'⚑ Marked for review':''):btn(run.flags[id]?'⚑ Marked for review':'⚐ Mark for review','flag','','flag')}
    </div>
    ${run.finished&&visits.length?`<details open><summary>${visits.length} visits · ${clock(visits.reduce((n,v)=>n+v.ms,0))}</summary>${visits.map((v,i)=>row('Visit '+(i+1)+' · '+clock(v.ms),(v.answer||'Left blank')+(v.flag?' · Flagged':''))).join('')}</details>`:''}
    ${c?`<details class="context" ${newVisit||openContext?"open":""}><summary>${esc(c.title)} · Q${esc(c.range)}</summary><p>${esc(c.context)}</p><pre>${esc(c.diagram)}</pre>${tables(c.tables)}
    ${c.nums.indexOf(+id)>0?'<details><summary>Earlier questions</summary>'+c.nums.slice(0,c.nums.indexOf(+id)).map(n=>'<p>'+esc(p.questions[n].prompt)+'</p>').join('')+'</details>':''}</details>`:''}
    <h3>${esc(q.prompt)}</h3>
    ${Object.entries(q.options).map(([l,text])=>btn('<b>'+l+'</b> '+esc(text),'pick',l,'option '+(locked&&l===key?'good':selected===l?locked?'bad':'picked':''),locked)).join('')}
    ${locked?`<div class="answers"><div class="${selected===key?'good':'bad'}"><small>Your answer</small>${selected||'Skipped'}</div><div class="good"><small>Correct answer</small>${key}</div></div>
    ${btn(explanation?'Hide explanation':'View explanation →','explain','','red')}
    ${explanation?`<p>${esc(q.explanation||'Only the answer key is available for this question.')}</p>${tables(q.solutionTables)}<p>${esc(q.note)}</p>${p?'<small>'+esc(p.file)+' · Key page '+esc(p.keyPage||q.page||'—')+'</small>':''}`:''}
    ${!p?btn(known[id]?'✓ Learned':'Mark learned','known',id):''}`:
    btn('Clear','clear','','',!selected)+(mode==='Practice'?btn('Check answer','check','','red',!selected):'')}
    <div class="filters bottom">${btn('← Previous','jump',index-1,'',index===0)}<div class="push"></div>
    ${index<questions.length-1?btn('Next →','jump',index+1,'red'):btn(run.finished?'Results':'Finish',run.finished?'results':'submit','','red')}</div></div>
    <aside id="palette"><small>Question palette · ${questions.length}</small>
    <p>${Object.entries(states).map(([s,label])=>[questions.filter(k=>state(k)===s).length,label]).filter(([n])=>n).map(([n,l])=>n+' '+l).join(' · ')}</p>
    <div class="palette">${palette}</div><p>● Purple dot indicates a review flag</p>
    ${run.finished?btn('Back to results','results'):btn('Submit attempt','submit','','red')}</aside></section>`;
    tick();
}
function tick(){
    if(view!=='question'||run.finished||mode!=='Mock')return;
    if(expired()){finish();return}
    document.querySelector('#timer').textContent=clock(run.deadline-Date.now()+999)+' left';
}
setInterval(tick,500);
window.addEventListener('pagehide',leave);
window.addEventListener('pageshow',e=>{if(e.persisted&&view==='question'&&!run.finished)enter(index)});
root.addEventListener('input',e=>{
    if(e.target.type!=='search')return;
    search=e.target.value;
    if(view==='learn')wordCards();else cards();
});
root.addEventListener('click',e=>{
    const b=e.target.closest('[data-action]');
    if(!b)return;
    if(view==='question'&&expired()){finish();return}
    const {action,value}=b.dataset;
    const id=questions?.[index];
    switch(action){
        case 'home':leave();search='';filter='All';library();return;
        case 'subject':subject=value;mode=value==='Vocab'?'Learn':'Practice';search='';filter='All';library();return;
        case 'mode':mode=value;filter='All';library();return;
        case 'filter':filter=value;library();return;
        case 'open':deck=[...pyqs,...vocab].find(d=>d.id===value);start();return;
        case 'quiz':mode='Practice';start();return;
        case 'known':
            known[value]=!known[value];write(profileKey,profile);
            if(view==='learn'){wordCards();return}break;
        case 'jump':if(+value!==index||view==='results')enter(+value);else scrollTo(0,0);return;
        case 'results':results();return;
        case 'review':enter(Math.max(0,questions.findIndex(k=>state(k)==='bad')));explanation=true;question();document.querySelector('.answers')?.scrollIntoView();return;
        case 'retake':if(confirm('Replace this result and start again?'))start(true);return;
        case 'flag':run.flags[id]=!run.flags[id];break;
        case 'pick':run.picks[id]=value;break;
        case 'clear':delete run.picks[id];break;
        case 'check':run.checked[id]=true;break;
        case 'explain':explanation=!explanation;break;
        case 'submit':if(confirm('Submit '+score(run).answered+' of '+questions.length+' answered questions and see results?'))finish();return;
        default:return;
    }
    saveRun();question();
});
document.addEventListener('keydown',e=>{
    if(view!=='question'||e.target.matches('select,input')||e.altKey||e.ctrlKey||e.metaKey)return;
    const next=index+({ArrowRight:1,ArrowLeft:-1,ArrowDown:5,ArrowUp:-5}[e.key]??NaN);
    if(next>=0&&next<questions.length){e.preventDefault();enter(next)}
});
library();
