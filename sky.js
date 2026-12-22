// Deterministic artwork keeps the sky stable across library searches.
function sky(){
    const stars=Array.from({length:135},(_,i)=>{
        const x=(i*137.7)%800,y=(i*i*3.37)%320;
        return i%13===0?`<path transform="translate(${x} ${y})" d="M0 -6Q0 0 5 0Q0 0 0 6Q0 0 -5 0Q0 0 0 -6" />`:
            `<circle cx="${x}" cy="${y}" r="${.45+i%4*.29}" opacity="${.34+(i%6)/10}"/>`;
    }).join('');
    const bands=Array.from({length:58},(_,i)=>`<path d="M-130 ${i*4-116} q120 ${30+9*Math.sin(i)} 260 -6" stroke="${i%3?'#ffdfba':'#69274c'}" opacity="${.05+(i%5)*.04}" stroke-width="${i%4+1}"/>`).join('');
    return `<svg class="sky" aria-hidden="true" viewBox="0 0 800 320">
    <defs>
      <radialGradient id="gas" cx=".24" cy=".17" r=".88">
        <stop stop-color="#fff6ca"/><stop offset=".36" stop-color="#ffb980"/><stop offset=".68" stop-color="#ec776c"/><stop offset=".87" stop-color="#783c68"/><stop offset="1" stop-color="#271e49"/>
      </radialGradient>
      <linearGradient id="ice"><stop stop-color="#83efec"/><stop offset=".6" stop-color="#b9afff"/><stop offset="1" stop-color="#ffb89d"/></linearGradient>
      <clipPath id="disc"><circle r="104"/></clipPath>
      <g id="rings" fill="none" stroke="url(#ice)">
        <ellipse rx="203" ry="37" stroke-width="2"/><ellipse rx="187" ry="33" stroke-width="11" opacity=".85"/>
        <ellipse rx="172" ry="29" stroke-width="4"/><ellipse rx="219" ry="42" opacity=".65"/>
      </g>
      <clipPath id="front"><rect x="-230" width="460" height="60"/></clipPath>
    </defs>
    <g fill="white">${stars}</g>
    <g transform="translate(468 155) rotate(-19)">
      <g fill="none" stroke="#b2dfff" stroke-opacity=".32"><ellipse rx="318" ry="91"/><ellipse rx="385" ry="137" stroke-dasharray="3 7"/></g>
      <use href="#rings"/>
      <circle r="104" fill="url(#gas)"/><g fill="none" clip-path="url(#disc)">${bands}</g>
      <use href="#rings" clip-path="url(#front)"/>
    </g>
    <circle class="moon" cx="222" cy="99" r="23" fill="url(#gas)"/>
    <circle class="moon" cx="691" cy="212" r="11" fill="url(#ice)"/>
    <path class="meteor" d="M330 26l-91 43 7-5z" fill="#ffeee5"/>
    </svg>`;
}
function emblem(id){
    const n=[...id].reduce((a,c)=>31*a+c.charCodeAt(0),0)%1000;
    return `<svg class="emblem" viewBox="-32 -32 64 64" aria-hidden="true">
        <circle r="30" fill="currentColor" opacity=".11"/>
        <g transform="rotate(${n%180})" stroke="currentColor" fill="none" stroke-width="1.4">
        ${Array.from({length:2+n%5},(_,i)=>`<ellipse rx="23" ry="${7+n%7}" transform="rotate(${i*180/(2+n%5)})"/>`).join('')}
        <circle r="4" fill="currentColor"/><circle cx="23" r="2.5" fill="currentColor"/></g></svg>`;
}
