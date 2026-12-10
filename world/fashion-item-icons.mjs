// Small, model-inspired equipment illustrations; no extra WebGL context or network requests.
const hat=(c,t)=>`<path d="M9 39Q9 15 31 10Q46 7 49 34L55 42Z" fill="${c}"/><path d="M12 31Q32 21 49 34" fill="none" stroke="#ffffff" opacity=".28" stroke-width="3"/><rect x="7" y="36" width="47" height="12" rx="6" fill="${t}"/><circle cx="51" cy="35" r="7" fill="${t}"/>`;
const boot=(c,t)=>`<path d="M10 12H26L25 36Q35 40 32 49Q19 54 8 49Z M37 12H52L51 36Q61 40 58 49Q45 54 35 49Z" fill="${c}"/><path d="M10 14H26M37 14H52" stroke="${t}" stroke-width="5"/><path d="M9 47Q20 51 31 47M36 47Q47 51 57 47" stroke="#655169" opacity=".4" stroke-width="3" fill="none"/>`;
const moonHair='<path d="M14 17Q3 26 8 57L15 53Q17 34 24 23M50 17Q61 26 56 57L49 53Q47 34 40 23" fill="#eeb542"/><circle cx="15" cy="16" r="9" fill="#f5c85c"/><circle cx="49" cy="16" r="9" fill="#f5c85c"/><circle cx="15" cy="16" r="4" fill="#c0193a"/><circle cx="49" cy="16" r="4" fill="#c0193a"/><path d="M13 34Q8 13 32 13Q56 13 51 34L43 27L37 35L30 25L22 33Z" fill="#f5cb72"/><path d="M22 32L32 37L42 32" fill="none" stroke="#d9a24b" stroke-width="2"/><ellipse cx="32" cy="36" rx="3" ry="4" fill="#c0193a"/>';
const shapes={
 'santa-hat':hat('#c43c4e','#fff7ed'),
 'fashion-lavender-hat':hat('#9c82c8','#f5e9ff'),
 'fashion-ivory-hat':hat('#e7d5ae','#fff7e6'),
 'winter-scarf':'<path d="M14 18Q32 8 49 18L47 34Q33 40 16 33Z" fill="#c74455"/><path d="M18 29L16 55L29 52L32 31M36 31L39 55L51 53L46 29" fill="#b73349"/><path d="M14 23Q32 15 49 23M16 29Q32 21 48 29M19 46L28 45M40 46L49 45" stroke="#f5a2a6" stroke-width="2" fill="none"/><path d="M32 15V28M26 19L38 24M26 24L38 19" stroke="#fff6ed" stroke-width="2"/>',
 'pikachu-outfit':'<path d="M16 22L10 5Q10 1 15 4L25 18M39 18L49 4Q54 1 54 6L48 24" fill="#f1cb46"/><path d="M10 5L14 15L20 11L15 4M49 4L44 12L51 15L54 6" fill="#40343d"/><path d="M15 32Q7 28 10 20Q32 8 54 20Q57 28 49 32L55 44L46 48L43 58H21L18 48L9 44Z" fill="#f6d54f"/><path d="M18 31Q32 38 46 31M32 38V55" stroke="#bb9035" stroke-width="2" fill="none"/><circle cx="19" cy="27" r="4" fill="#e85a53"/><circle cx="45" cy="27" r="4" fill="#e85a53"/>',
 'pikachu-tail':'<path d="M13 57L29 38L22 31L35 19L27 10L52 4L57 23L42 30L49 37L28 55Z" fill="#f5d449" stroke="#c79a35" stroke-width="2"/><path d="M13 57L28 55L35 47L26 41Z" fill="#9b643d"/>',
 'elsa-hair':'<path d="M13 37Q6 12 31 9Q55 8 53 29L46 43L42 24Q25 35 13 37Z" fill="#e7d9ba"/><path d="M18 30Q25 14 40 17M22 31Q35 19 45 22" fill="none" stroke="#fff8e7" stroke-width="3"/><path d="M45 31Q49 36 43 41Q52 45 45 50Q51 55 40 60L33 57Q42 51 36 46Q44 42 38 37Z" fill="#f5e9d2" stroke="#c5b391" stroke-width="1.5"/><path d="M49 16V26M44 19L54 24M44 24L54 19" stroke="#8ed7ee" stroke-width="2"/>',
 'elsa-dress':'<path d="M22 8L30 15H34L42 8L54 18L46 32L40 27L43 37L55 57Q32 63 9 57L21 37L24 27L18 32L10 18Z" fill="#49b7d4"/><path d="M23 15L32 26L41 15L37 34H27Z" fill="#aee9f5"/><path d="M28 35L18 56M35 35L46 56" stroke="#d2f5fa" stroke-width="2" opacity=".8"/><path d="M32 43V54M26 46L38 52M26 52L38 46" stroke="#e7fcff" stroke-width="2"/>',
 'elsa-cape':'<path d="M22 9Q32 16 42 9L56 56Q32 63 8 56Z" fill="#a4dfed" stroke="#73b7d4" stroke-width="2"/><path d="M25 15L18 55M39 15L46 55" stroke="#e7faff" stroke-width="2"/><path d="M32 30V48M24 34L40 44M24 44L40 34" stroke="#fff" stroke-width="2"/>',
 'elsa-shoes':'<path d="M7 39Q12 30 21 32L26 17L32 18L31 44Q27 52 8 49Z M34 39Q39 30 48 32L53 17L59 18L58 44Q54 52 35 49Z" fill="#8cd1e9" stroke="#c7ecf7" stroke-width="2"/><path d="M10 40L25 35M37 40L52 35" stroke="#fff" stroke-width="2"/>',
 'mojiri-hair':'<path d="M8 43V30Q8 7 32 7Q56 7 56 30V43Q49 54 43 46L43 29Q32 34 19 29V46Q13 51 8 43Z" fill="#29262c"/><path d="M15 25Q21 13 31 12M23 27Q29 14 36 13M32 27Q38 15 44 19" stroke="#57515b" stroke-width="2" fill="none"/>',
 'mojiri-marker':'<ellipse cx="32" cy="32" rx="20" ry="17" fill="#fff4e2"/><ellipse cx="32" cy="35" rx="12" ry="9" fill="none" stroke="#26232a" stroke-width="5"/>',
 'mojiri-top':'<path d="M19 9L29 14H35L45 9L56 20L49 46L42 43V56H22V43L15 46L8 20Z" fill="#4f515b"/><path d="M25 14L32 21L39 14L37 54H27Z" fill="#dbd3c9"/><path d="M28 20V53M34 20V53M25 28H40M25 37H40M25 46H40" stroke="#937a77" stroke-width="1.6"/><path d="M19 12L25 30L20 36M45 12L39 30L44 36" fill="none" stroke="#777784" stroke-width="2"/>',
 'mojiri-bottom':'<path d="M13 14H51L55 49L36 52L32 39L28 52L9 49Z" fill="#d8c6a6" stroke="#b19b7f" stroke-width="2"/><path d="M14 19H50M13 44L28 46M36 46L51 44M18 23L23 31M46 23L41 31M32 20V33" fill="none" stroke="#a99377" stroke-width="2"/>',
 'mojiri-feet':boot('#37343d','#4a4650'),
 'gamst-goggles':'<path d="M4 26Q32 13 60 26L60 35Q32 23 4 35Z" fill="#3196b5"/><path d="M7 23Q17 16 28 24L29 35Q19 46 7 37Z M36 24Q47 16 57 23L57 37Q45 46 35 35Z" fill="#657b8e" stroke="#55b4d1" stroke-width="5"/><path d="M29 29H35M12 26L21 23M41 26L50 23" stroke="#bde3ee" stroke-width="2"/>',
 'gamst-watergun':'<path d="M8 19H43L56 25V36H36L32 49H20L24 35H8Z" fill="#54b8d7" stroke="#368eae" stroke-width="2"/><rect x="10" y="19" width="28" height="15" rx="6" fill="#ffdc83"/><rect x="45" y="24" width="13" height="10" rx="3" fill="#ed8d48"/><path d="M18 24H32" stroke="#fff4c8" stroke-width="3"/>',
 'moon-hair':moonHair,
 'moon-wand':'<path d="M30 29H37V59H30Z" fill="#ec76a9" stroke="#d1578c" stroke-width="2"/><path d="M32 5Q10 6 13 24Q17 40 35 31Q46 26 46 16Q40 27 29 23Q20 18 24 10Z" fill="#f5cb66" stroke="#cf9b3d" stroke-width="2"/><path d="M33 11L43 20L33 30L23 20Z" fill="#c69aea" stroke="#f1dfff" stroke-width="2"/>',
 'moon-blouse':'<path d="M19 10L27 16H37L45 10L55 22L46 30L42 26V55H22V26L18 30L9 22Z" fill="#fff8ee" stroke="#d8cccd" stroke-width="2"/><path d="M19 12L32 32L45 12L40 25L32 36L24 25Z" fill="#274bb0"/><path d="M32 32L20 28L22 40L32 36L42 40L44 28Z" fill="#c0193a"/><circle cx="32" cy="34" r="3" fill="#eeb542"/>',
 'moon-skirt':'<path d="M22 14H42L55 52Q32 61 9 52Z" fill="#2446ae" stroke="#1b368c" stroke-width="2"/><path d="M25 19L20 53M32 19V55M39 19L44 53" stroke="#6683d5" stroke-width="2"/><path d="M10 51Q32 59 54 51" fill="none" stroke="#eeb542" stroke-width="2"/>',
 'moon-boots':boot('#c0193a','#fff8ee'),
 'royal-hat':'<path d="M19 16L8 8L10 30L19 35M45 16L56 8L54 30L45 35" fill="#343039"/><path d="M17 22Q32 8 47 22L49 49H15Z" fill="#27242a"/><path d="M19 26Q32 18 45 26" fill="none" stroke="#625960" stroke-width="2"/>',
 'royal-robe':'<path d="M19 9L28 15H36L45 9L57 25L48 38L42 33L48 58H16L22 33L16 38L7 25Z" fill="#a51b32"/><path d="M25 12L32 22L39 12M17 34H47" fill="none" stroke="#e0b66c" stroke-width="4"/><circle cx="32" cy="29" r="9" fill="#d5aa55"/><path d="M28 30Q38 18 37 31Q32 37 27 29" fill="none" stroke="#a51b32" stroke-width="2"/><path d="M19 38H45" stroke="#78a788" stroke-width="3"/>',
 'royal-shoes':boot('#29262c','#6b5a4f'),
 'royal-fan':'<path d="M32 54L5 22Q32 -2 59 22Z" fill="#e7c77e" stroke="#b18b48" stroke-width="2"/><path d="M32 54L13 17M32 54L22 11M32 54V9M32 54L42 11M32 54L51 17" stroke="#a47c38" stroke-width="1.6"/><path d="M24 31Q18 21 20 16M20 22L15 19M21 25L26 20M40 29Q43 19 47 17M43 23L49 22" stroke="#6e8859" stroke-width="2" fill="none"/><circle cx="32" cy="54" r="3" fill="#78552e"/>'
};
const sets={'christmas-preview-set':['santa-hat','winter-scarf'],'pikachu-preview-set':['pikachu-outfit','pikachu-tail'],'elsa-preview-set':['elsa-hair','elsa-dress'],'mojiri-preview-set':['mojiri-hair','mojiri-top'],'gamst-preview-set':['gamst-goggles','gamst-watergun'],'moon-preview-set':['moon-hair','moon-blouse'],'royal-preview-set':['royal-hat','royal-robe']};
const urls=new Map();
export function fashionIconURL(id){
 if(urls.has(id))return urls.get(id);
 let body=shapes[id];const parts=sets[id];if(parts)body=parts.map((p,i)=>'<g transform="translate('+(i*27-2)+' 12) scale(.60)">'+shapes[p]+'</g>').join('');
 if(!body)return null;
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><ellipse cx="32" cy="59" rx="23" ry="3" fill="#645473" opacity=".10"/><g stroke-linecap="round" stroke-linejoin="round">'+body+'</g></svg>';
 const url='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);urls.set(id,url);return url;
}
export function setFashionIcon(node,item){
 node.replaceChildren();if(!item){node.textContent='—';return;}
 const src=fashionIconURL(item.id);if(!src){node.textContent=item.icon||'';return;}
 const img=document.createElement('img');img.className='with-fashion-icon';img.alt='';img.setAttribute('aria-hidden','true');img.decoding='async';img.src=src;node.append(img);
}
