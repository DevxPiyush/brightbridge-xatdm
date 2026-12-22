// Keep the existing progress keys so completed activities survive the redesign.
const progressKey='brightbridge-chronicles-v2';
const progress=read(progressKey);
progress.missed ||= {};
progress.historicalWins ||= {};
profile.missions ||= {};
profile.flows ||= {};
const topicFlows=[[0,3,4],[1,7],[7],[5,6],[4,6],[7],[8],[9],[2],[10],[10],[0,10]];
const themeNames=['HR & workplace','Business & commercial','Logic / numerical','Society & public policy',
    'Education & institutions','Ethics & misconduct','Operations & safety','Personal & career'];
const themeIndex=id=>'HBLSIEOP'.indexOf(D.index[id][2]);
const caseSets=D.stories.map((s,i)=>({id:'case'+i,title:s.title,kind:'case',items:[i]}));
const quick={id:'quick',title:'Mixed vocabulary',items:D.words.map(w=>w.id),limit:10};
const mixed={id:'mixed',title:'Mixed workplace cases',kind:'case',items:D.stories.map((_,i)=>i)};
const themeSets=pyqs.map(p=>({id:'theme'+p.id,title:'XAT '+p.id+' · Themes',kind:'theme',
    items:D.index.map((r,i)=>+p.id===r[0]?i:-1).filter(i=>i>=0)})).filter(d=>d.items.length);
const drillSets=[mixed,...caseSets,...themeSets];
const missedWords=()=>D.words.filter(w=>progress.missed[w.id]).map(w=>w.id);
const subjects=()=>segment(['PYQs','Vocab','Drills','Progress'],subject,'subject');
function storeProgress(){
    write(profileKey,profile);
    write(progressKey,progress);
}
function credit(map,id,points){
    if(!map[id])profile.xp=(profile.xp||0)+points;
    map[id]=true;
}
function recordAnswer(id){
    if(deck.paper||!run.picks[id])return;
    run.recorded ||= {};
    if(run.recorded[id])return;
    run.recorded[id]=true;
    const correct=run.picks[id]===run.keys[id];
    if(deck.kind==='case'){
        if(correct)credit(profile.missions,id,30);
    }else if(deck.kind==='theme'){
        const [year,range]=D.index[id];
        if(correct)credit(progress.historicalWins,year+'-'+range,3);
    }else{
        progress.battles=(progress.battles||0)+1;
        if(correct){
            progress.wins=(progress.wins||0)+1;
            progress.streak=(progress.streak||0)+1;
            progress.bestStreak=Math.max(progress.bestStreak||0,progress.streak);
            delete progress.missed[id];
            credit(known,id,5);
        }else{
            progress.streak=0;
            progress.missed[id]=true;
        }
    }
}
function drillQuestion(id){
    if(deck.kind==='case'){
        const s=D.stories[id];
        return {prompt:s.scene+'\n\n'+s.q,options:Object.fromEntries(s.opts.map((o,i)=>['ABCDE'[i],o])),
            explanation:s.why+'\n\nKey terms · '+s.terms.join(', ')+'\nRelated questions · '+s.anchor};
    }
    const [year,range,,title]=D.index[id];
    return {prompt:year+' · Q'+range+' · '+title+'\n\nWhich theme best describes this case?',
        options:Object.fromEntries(run.choices[id].map((k,i)=>['ABCD'[i],themeNames[k]])),
        explanation:'Study guide classification · '+themeNames[themeIndex(id)]+'\nThis label is for revision and is not an official XAT answer.'};
}
function drills(){
    const flows=mode==='Sequences';
    const list=flows?D.flows:mode==='Themes'?themeSets:[mixed,...caseSets];
    root.innerHTML=header(subjects())+`<section class="intro box">${sky()}<div class="hero-text"><small>03 / Applied practice</small><h1>Decision drills</h1>
    ${flows?'Rebuild processes and reporting chains in order.':mode==='Themes'?'Identify case themes using the study guide classifications.':'Work through original workplace scenarios individually or as a mixed test.'}</div>
    ${segment(['Cases','Sequences','Themes'],mode,'mode')}</section>
    <section class="box library"><div id="cards">${list.map((d,i)=>{
        const a=attempts[keyFor(d)];
        const done=flows?profile.flows[i]:d.kind==='theme'?d.items.filter(k=>progress.historicalWins[D.index[k].slice(0,2).join('-')]).length:profile.missions[d.items[0]];
        const info=flows?row('Steps',d.steps.length)+row('Status',done?'Solved':'New'):
            d===mixed?row('Questions',12)+row('Best', (progress.bossBest||0)+'/12'):
            d.kind==='theme'?row('Identified',done+' / '+d.items.length):
            row('Topic',esc(D.stories[i-1].dept))+row('Status',done?'Solved':'Try case');
        return `<article><h3>${esc(d.title)}</h3>${info}<div class="push"></div>
        ${btn(flows?'Arrange steps →':a?.finished?'View results →':a?'Resume →':'▶ Start',flows?'sequence':'open',flows?i:d.id,'red')}</article>`;
    }).join('')}</div></section>`;
}
let flowId, ordered, pool;
function sequence(result=''){
    view='sequence';
    const f=D.flows[flowId];
    root.innerHTML=header(btn('← Sequences','home'))+`<section class="box"><h1>${esc(f.title)}</h1><p>${esc(f.desc)}</p>
    <div class="filters">${pool.filter(i=>!ordered.includes(i)).map(i=>btn(esc(f.steps[i][0]),'append',i)).join('')}</div>
    <h3>Your order · ${ordered.length} / ${pool.length}</h3>
    ${ordered.map((k,i)=>btn((i+1)+'. '+esc(f.steps[k][0])+' · '+esc(f.steps[k][1])+' ×','remove',i,'option')).join('')}
    <div class="filters">${btn('Check order','verify','','red',ordered.length!==pool.length)}
    ${btn('Restart','sequence',flowId)}${btn('Next sequence →','sequence',(flowId+1)%D.flows.length)}</div>
    <p role="status">${result}</p><details><summary>Study the sequence</summary>${f.steps.map(([name,desc],i)=>row((i+1)+'. '+esc(name),esc(desc))).join('')}</details>
    <small>Related questions · ${esc(f.anchor)}</small></section>`;
}
let queue, flashTotal;
function flash(reveal=false){
    view='flash';
    const w=D.words[queue[0]];
    root.innerHTML=header(btn('← Vocab','home'))+`<section class="box recall">
    ${w?`<small>Flashcard ${flashTotal-queue.length+1} / ${flashTotal}</small>
    <h1>${esc(w.w)}</h1><p>${esc(w.sub)}</p>
    ${reveal?`<h3>${esc(w.m)}</h3>${btn('Review later','remember','no')}${btn('I know it →','remember','yes','red')}`:btn('Show definition','flip','','red')}`:
    `<h1>Review complete</h1><p>${missedWords().length} words saved for further review.</p>${btn('Return to vocabulary','home','','red')}`}</section>`;
}
function dashboard(){
    const complete=Object.values(attempts).filter(a=>a.finished);
    root.innerHTML=header(subjects())+`<section class="intro box">${sky()}<div class="hero-text"><small>04 / Overview</small><h1>Study progress</h1>${complete.length} completed attempts</div></section><section class="box"><h2>Performance</h2>
    ${row('Words learned',D.words.filter(w=>known[w.id]).length+' / '+D.words.length)}
    ${row('Vocabulary accuracy',(progress.wins||0)+' / '+(progress.battles||0))}
    ${row('Best vocabulary streak',progress.bestStreak||0)}${row('Workplace cases solved',Object.values(profile.missions).filter(Boolean).length+' / 12')}
    ${row('Mixed test best',(progress.bossBest||0)+' / 12')}${row('Sequences solved',Object.values(profile.flows).filter(Boolean).length+' / '+D.flows.length)}
    ${row('Case themes identified',Object.keys(progress.historicalWins).length)}${row('Study points',profile.xp||0)}
    ${btn('Review missed words · '+missedWords().length,'missed','','red',!missedWords().length)}</section>
    <section class="box"><h2>Topic mastery</h2><p>Complete the case, related sequences and vocabulary for each topic.</p>
    ${vocab.map((d,i)=>{
        const n=d.items.filter(k=>known[k]).length, f=topicFlows[i].filter(k=>profile.flows[k]).length;
        const mastered=n===d.items.length&&profile.missions[i]&&f===topicFlows[i].length;
        return row((mastered?'✓ ':'')+esc(d.title),n+' words · '+(profile.missions[i]?'Case solved':'Case pending')+' · '+f+'/'+topicFlows[i].length+' sequences');
    }).join('')}</section>`;
}
function activity(action,value){
    switch(action){
        case 'sequence':
            flowId=+value;ordered=[];pool=shuffle(D.flows[flowId].steps.map((_,i)=>i));sequence();scrollTo(0,0);break;
        case 'append':ordered.push(+value);sequence();break;
        case 'remove':ordered.splice(+value,1);sequence();break;
        case 'verify':
            if(ordered.every((k,i)=>k===i)){
                credit(profile.flows,flowId,15);storeProgress();sequence('Correct! Sequence completed.');
            }else sequence('Check step '+(ordered.findIndex((k,i)=>k!==i)+1)+'. Select a step to remove it.');
            break;
        case 'missed':
        case 'flash':
            subject='Vocab';mode='Learn';
            queue=shuffle(action==='missed'?missedWords():[...deck.items]);flashTotal=queue.length;flash();scrollTo(0,0);break;
        case 'flip':flash(true);break;
        case 'remember':{
            const id=queue.shift();
            if(value==='yes'){credit(known,id,5);delete progress.missed[id]}
            else progress.missed[id]=true;
            storeProgress();flash();break;
        }
    }
}
