// 시험·문제 화면의 면접관 아바타. 동작은 css/app.css의 .av (기본 = 대기, .speaking = 질문 중, .listening = 녹음 중)
export const AVATAR_SVG = `<svg class="av" viewBox="0 0 240 240" aria-hidden="true">
<defs><clipPath id="avFrame"><circle cx="120" cy="120" r="116"/></clipPath><clipPath id="avMouth"><ellipse cx="120" cy="138" rx="11" ry="8"/></clipPath></defs>
<g clip-path="url(#avFrame)"><path fill="#cfe0fb" d="M0 0h240v240H0z"/><path fill="#e6effd" d="M22 20h62v104H22zM156 20h62v104h-62z"/><path fill="#b9d0f5" d="M0 172h240v68H0z"/>
<g class="body">
<path fill="#3a2a28" d="M120 34c-43 0-61 31-59 70 1 27-6 46-9 60 18 13 118 13 136 0-3-14-8-33-9-60 2-39-16-70-59-70z"/>
<path fill="#24407a" d="M30 246c0-40 22-56 58-64l32 12 32-12c36 8 58 24 58 64z"/>
<path fill="#fff" d="M96 179l24 47 24-47-10-6h-28z"/>
<path fill="#e3a988" d="M104 148h32v29c0 9-7 17-16 23-9-6-16-14-16-23z"/>
<path fill="#1b3263" d="M94 177l-15 9 5 21 36 33v-14zM146 177l15 9-5 21-36 33v-14z"/>
<g class="head">
<path fill="#d18f6e" opacity=".55" d="M104 154c9 9 23 9 32 0v8c-10 8-22 8-32 0z"/>
<ellipse cx="76" cy="112" rx="7" ry="11" fill="#eab596"/><ellipse cx="164" cy="112" rx="7" ry="11" fill="#eab596"/>
<path fill="#f5c6a8" d="M77 92c0-30 18-44 43-44s43 14 43 44v18c0 28-21 52-43 52s-43-24-43-52z"/>
<ellipse cx="91" cy="126" rx="8" ry="5" fill="#ee9f8c" opacity=".45"/><ellipse cx="149" cy="126" rx="8" ry="5" fill="#ee9f8c" opacity=".45"/>
<g fill="#fff"><ellipse cx="102" cy="107" rx="8.5" ry="6.5"/><ellipse cx="138" cy="107" rx="8.5" ry="6.5"/></g>
<g fill="#442d27"><circle cx="102" cy="107" r="5.3"/><circle cx="138" cy="107" r="5.3"/></g>
<g fill="#fff"><circle cx="104" cy="105" r="1.6"/><circle cx="140" cy="105" r="1.6"/></g>
<g class="lids" fill="#f5c6a8" stroke="#3a2a28" stroke-width="1.5"><ellipse cx="102" cy="107" rx="9.5" ry="7.5"/><ellipse cx="138" cy="107" rx="9.5" ry="7.5"/></g>
<g fill="none" stroke="#3a2a28" stroke-linecap="round"><path stroke-width="2.6" d="M92 105c3-6 15-8 19-1M148 105c-3-6-15-8-19-1"/><path stroke-width="3" d="M91 93c5-4 13-5 19-2M149 93c-5-4-13-5-19-2"/></g>
<path fill="none" stroke="#d18f6e" stroke-width="2.4" stroke-linecap="round" d="M119 112l-3 11c1 2 4 3 7 1"/>
<path class="smile" fill="none" stroke="#b64a4d" stroke-width="3.2" stroke-linecap="round" d="M107 136c7 8 19 8 26 0"/>
<g class="talk"><g clip-path="url(#avMouth)"><path fill="#7d2932" d="M106 128h28v20h-28z"/><path fill="#fff" d="M106 128h28v6h-28z"/><ellipse cx="120" cy="147" rx="8" ry="5" fill="#e27c7c"/></g><ellipse cx="120" cy="138" rx="11" ry="8" fill="none" stroke="#b64a4d" stroke-width="2.4"/></g>
<path fill="#4a3532" d="M73 108c-5-42 14-65 49-65 34 0 51 23 45 65-5-9-7-19-9-28-20 1-39-5-50-17-5 15-16 23-27 27-3 6-5 12-8 18z"/>
</g></g></g></svg>`;

/** mode: '' (대기) | 'speaking' | 'listening' */
export const setAvatar = (view, mode) => view.querySelector('.av')?.setAttribute('class', `av ${mode}`);
