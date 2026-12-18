(function(){
"use strict";
const esc=x=>String(x??"").replace(/[&<>"']/g,a=>"&#"+a.charCodeAt(0)+";");
const labels={pending:"بانتظار رد الأسرة",yes:"مؤكد",no:"غير مشارك"};
const opt=(value,title)=>'<option value="'+esc(value)+'">'+esc(title)+'</option>';
const options=items=>items.map(x=>opt(x,x)).join("");
const age=r=>Number(String(r.ageNow||r.age).replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)).match(/\d+/)?.[0]||999);
async function compress(file,budget){
  const img=await createImageBitmap(file);
  try{
    const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
    for(let size=1900;size>=600;size=Math.floor(size*.78)){
      const k=Math.min(1,size/Math.max(img.width,img.height));
      canvas.width=Math.max(1,Math.round(img.width*k));canvas.height=Math.max(1,Math.round(img.height*k));
      ctx.fillStyle="white";ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      const jpg=canvas.toDataURL("image/jpeg",.85).split(",")[1];
      if(jpg.length<=budget)return jpg;
    }
    throw Error("أرسل الصور على دفعات أصغر.");
  }finally{img.close();}
}
let demo;
window.openHandwriting=function(host,api){
  if(window.PORTAL_DEMO){
    demo=demo||createCourseDemo(host.id==="aHandwriting");
    api=demo;
  }
  const root=document.createElement("div");root.className="hw";host.replaceChildren(root);
  const call=(op,data={})=>api("handwriting",{op,...data});
  let data,page=0,filters={},busy=false,cache=new Map();
  const find=q=>root.querySelector(q);
  const val=name=>find('[name="'+name+'"]').value;
  function message(text){find("[role=status]").textContent=text;}
  async function load(msg=""){
    data=await call("list");
    data.rows=(data.rows||[]).map(r=>({...r,teachers:Array.isArray(r.teachers)?r.teachers:[],level:String(r.level||""),status:labels[r.status]?r.status:"pending"}));
    if(!root.isConnected)return;
    const {admin,review,rows,groups}=data;
    const confirmed=admin?rows.filter(r=>r.status==="yes"):[],ready=rows.filter(r=>r.canGroup&&!r.group);
    const names=[...new Set(rows.flatMap(r=>r.teachers))];
    const levels=[...new Set(rows.map(r=>r.level).filter(Boolean))];
    const stat=(n,s)=>'<div><b>'+n+'</b> '+s+'</div>';
    root.innerHTML='<section class="card"><div class="hwbar"><h2>دورة تحسين الخط</h2><button data-act="reload">تحديث</button></div>'+
      '<p>'+(admin?"رفع النموذج لا يؤكد الاشتراك. يلزم تأكيد الأسرة وصورة واحدة على الأقل قبل التوزيع.":review?"راجعي نماذج الخط وحددي المستوى، ثم اختاري المجموعة المناسبة للسن والمواعيد.":"ارفع صورة واضحة واحدة على الأقل من خط كل طالب. يمكنك إضافة أكثر من صورة.")+'</p>'+
      '<div class="hwstats">'+stat(rows.filter(r=>r.count).length,"لديهم نماذج")+
      (admin?stat(confirmed.length,"تأكيد الأسرة")+stat(confirmed.filter(r=>!r.count).length,"مؤكدون بلا صور"):
        review?stat(rows.filter(r=>r.canReview&&!r.level).length,"بانتظار التقييم"):stat(rows.filter(r=>r.canUpload&&!r.count).length,"لم تُرفع نماذجهم بعد"))+
      (review?stat(ready.length,"بانتظار التوزيع"):"")+'</div>'+
      (admin?'<details><summary>معلمة الدورة ومتابعة المعلمين</summary><div class="hwbar"><select aria-label="معلمة الخط" name="teacher">'+opt("","بدون إسناد")+options(data.teachers)+'</select><button data-act="assign">حفظ الإسناد</button></div>'+
       names.map(n=>{const rr=rows.filter(r=>r.teachers.includes(n)&&r.status!=="no");return '<p>'+esc(n)+' · رفع النماذج '+rr.filter(r=>r.count).length+' من '+rr.length+'</p>';}).join("")+'</details>':"")+
      (review?'<details open><summary>المجموعات</summary><div class="hwbar"><input name="new" maxlength="80" placeholder="اسم المجموعة وموعدها"><button data-act="create">إضافة مجموعة</button></div><div class="hwbar">'+groups.map(g=>'<button data-act="show" data-group="'+esc(g)+'">'+esc(g)+' · '+rows.filter(r=>r.group===g).length+'</button>').join("")+'</div></details>':"")+
      '<div class="hwbar"><input type="search" name="search" placeholder="الاسم أو الكود">'+
      '<select name="status" aria-label="تصفية الطلاب">'+opt("","كل الحالات")+(admin?Object.entries(labels).map(([k,v])=>opt(k,v)).join(""):"")+opt("missing","لم تُرفع نماذجهم بعد")+opt("uploaded","لديهم نماذج")+(review?opt("ready","بانتظار التوزيع")+opt("mine","طلابي فقط"):"")+'</select>'+
      (review?'<select name="group" aria-label="المجموعة">'+opt("","كل المجموعات")+options(groups)+'</select><select name="level" aria-label="المستوى">'+opt("","كل المستويات")+options(levels)+'</select><select name="by" aria-label="المعلم">'+opt("","كل المعلمين")+options(names)+'</select>':"")+
      '<input name="age" type="number" min="1" max="99" placeholder="السن"><button data-act="clear">مسح الفلاتر</button></div>'+
      '<div role="status"></div><div class="hwbar" data-pages></div><div class="hwgrid"></div></section>';
    if(admin)find("[name=teacher]").value=data.teacher;
    for(const k in filters){const el=find('[name="'+k+'"]');if(el)el.value=filters[k];}
    message(msg);render();
  }
  function render(){
    const {admin,review,groups}=data;
    const rows=data.rows.filter(r=>{
      const st=val("status");
      return (r.name+" "+r.code).toLowerCase().includes(val("search").trim().toLowerCase()) &&
        (!val("age")||age(r)===+val("age")) &&
        (!st||admin&&st===r.status||st==="mine"&&r.own||st==="missing"&&!r.count&&(admin?r.status!=="no":r.canUpload)||st==="uploaded"&&r.count||st==="ready"&&!r.group&&r.canGroup) &&
        (!review||(!val("group")||r.group===val("group"))&&(!val("level")||r.level===val("level"))&&(!val("by")||r.teachers.includes(val("by"))));
    }).sort((a,b)=>age(a)-age(b)||a.level.localeCompare(b.level,"ar")||a.name.localeCompare(b.name,"ar"));
    page=Math.max(0,Math.min(page,Math.ceil(rows.length/6)-1));
    find("[data-pages]").innerHTML='<b>الطلاب · '+rows.length+'</b>'+(rows.length>6?'<button data-act="prev" '+(!page?"disabled":"")+'>السابق</button><span>'+(page+1)+' / '+Math.ceil(rows.length/6)+'</span><button data-act="next" '+((page+1)*6>=rows.length?"disabled":"")+'>التالي</button>':"");
    find(".hwgrid").innerHTML=rows.slice(page*6,page*6+6).map(r=>{
      const select=(name,vals,v)=>'<select name="'+name+'">'+vals.map(([k,l])=>'<option value="'+esc(k)+'" '+(v===k?"selected":"")+'>'+esc(l)+'</option>').join("")+'</select>';
      return '<article data-code="'+esc(r.code)+'"><div class="hwbar"><strong>'+esc(r.name)+'</strong><small>'+esc(r.code)+'</small>'+(admin?'<span class="hwtag '+r.status+'">'+labels[r.status]+'</span>':"")+'</div>' +
        '<p>'+esc(r.ageNow?"السن الحالي · "+r.ageNow:"السن عند التسجيل · "+(r.age||"غير متاح"))+'<br>'+esc(r.teachers.join("، "))+'</p>'+
        (r.count?'<button data-act="zoom" class="hwphoto">تحميل النموذج…</button><div class="hwbar">'+Array.from({length:r.count},(_,i)=>'<button data-act="image" data-index="'+i+'">صورة '+(i+1)+'</button>').join("")+'</div>':'<p class="hwempty">لا يوجد نموذج حتى الآن</p>')+
        (r.note?'<p>'+esc(r.note)+'</p>':"")+
        (r.canUpload?'<details '+(!r.count?"open":"")+'><summary>إضافة نماذج</summary><label>صورة إلى ٤ صور في الدفعة<input name="images" type="file" accept="image/*" multiple></label><label>ملاحظات <input name="note" maxlength="250" value="'+esc(r.note)+'"></label><button data-act="upload">رفع الصور</button></details>':"")+
        (admin?'<details><summary>مراجعة الأسرة</summary><label>رد الأسرة'+select("family",Object.entries(labels),r.status)+'</label><label>السن الحالي بالسنوات<input type="number" min="1" max="99" name="ageNow" value="'+esc(r.ageNow)+'"></label><button data-act="family">حفظ رد الأسرة</button></details>':"")+
        (r.canReview?'<label>المستوى<input name="rating" maxlength="60" value="'+esc(r.level)+'" placeholder="مثال · مبتدئ"></label><label>المواعيد المناسبة<input name="schedule" maxlength="250" value="'+esc(r.schedule)+'"></label>'+
        (r.canGroup?'<label>المجموعة'+select("destination",[["","لم يُوزّع"],...groups.map(g=>[g,g])],r.group)+'</label>':"")+'<button data-act="review">'+(r.canGroup?"حفظ التقييم والتوزيع":"حفظ التقييم")+'</button>':"")+'</article>';
    }).join("")||"<p>لا يوجد طلاب مطابقون.</p>";
    find(".hwgrid").querySelectorAll(".hwphoto").forEach(b=>photo(b,0));
  }
  async function photo(b,index){
    const code=b.closest("article").dataset.code,key=JSON.stringify([code,index]);
    b.dataset.index=index;b.textContent="تحميل النموذج…";
    try{
      if(!cache.has(key)){
        if(cache.size>=12)cache.delete(cache.keys().next().value);
        cache.set(key,call("image",{code,index}));
      }
      const result=await cache.get(key);
      if(+b.dataset.index!==index)return;
      const img=new Image();img.alt="تكبير نموذج الخط";img.src="data:image/jpeg;base64,"+result.image;b.replaceChildren(img);
    }catch(e){cache.delete(key);b.textContent="تعذّر العرض · اضغط لإعادة المحاولة";}
  }
  root.oninput=e=>{
    if(!["search","age","by","level","status","group"].includes(e.target.name))return;
    page=0;filters[e.target.name]=e.target.value;render();
  };
  root.onclick=async e=>{
    const b=e.target.closest("[data-act]");if(!b||busy)return;
    const op=b.dataset.act,a=b.closest("article"),field=n=>a.querySelector('[name="'+n+'"]')?.value||"";
    const r=a?data.rows.find(x=>x.code===a.dataset.code):null;
    if(op==="image")return photo(a.querySelector(".hwphoto"),+b.dataset.index);
    if(op==="zoom"){
      if(!b.querySelector("img"))return photo(b,+b.dataset.index);
      const dialog=document.createElement("dialog");dialog.innerHTML='<button>إغلاق</button>';dialog.append(b.querySelector("img").cloneNode());root.append(dialog);
      dialog.onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();dialog.showModal();return;
    }
    if(["next","prev","clear","show"].includes(op)){
      if(op==="clear"||op==="show"){
        filters={};page=0;
        for(const el of root.querySelectorAll(".hwbar [name]"))if(!["new","teacher"].includes(el.name))el.value="";
        if(op==="show")find("[name=group]").value=filters.group=b.dataset.group;
      }else page+=op==="next"?1:-1;
      render();return;
    }
    busy=true;b.disabled=true;
    const original=b.textContent;b.textContent="جارٍ التنفيذ…";
    try{
      const payload=r?{code:r.code,rev:r.rev}:{};
      if(op==="assign")payload.teacher=val("teacher");
      if(op==="create")payload.group=val("new");
      if(op==="family"){
        payload.status=field("family");payload.ageNow=field("ageNow");
        if(r.group&&payload.status!=="yes"&&!confirm("سيخرج الطالب من مجموعته. هل تريد المتابعة؟"))return;
      }
      if(op==="review")Object.assign(payload,{level:field("rating"),schedule:field("schedule"),group:field("destination")});
      if(op==="upload"){
        const files=Array.from(a.querySelector("input[type=file]").files);
        if(!files.length||files.length>4)throw Error("اختر من صورة إلى أربع صور في الدفعة.");
        payload.note=field("note");payload.images=[];
        for(const f of files)payload.images.push(await compress(f,1300000/files.length));
      }
      if(!root.isConnected || host.hidden)return;
      if(op!=="reload")await call(op,payload);
      if(!root.isConnected || host.hidden)return;
      await load(op==="reload"?"تم التحديث":"تم الحفظ");
    }catch(err){message(err.message);b.insertAdjacentHTML("afterend",'<p role="alert">'+esc(err.message)+'</p>');}
    finally{busy=false;b.disabled=false;b.textContent=original;}
  };
  root.textContent="جارٍ تحميل طلاب دورة الخط…";
  load().catch(e=>{root.textContent=e.message;});
};
function createCourseDemo(admin){
 const entries=[],photos={},groups=["الأحد · ٥ مساءً","الأربعاء · ٦ مساءً"];
 let teacher="أ. منى";
 const names=["سلمى محمود","عمر علي","مريم خالد","يوسف أحمد","ليلى محمد","آدم حسن"];
const roster=names.map((name,i)=>({name,active:true,code:"S"+(101+i),age:(7+i)+" سنوات",teachers:[i<4?"أ. أحمد":"أ. نور"]}));
for(const i of [1,2,4,5]){
 const canvas=document.createElement("canvas");canvas.width=600;canvas.height=300;
 const ctx=canvas.getContext("2d");ctx.fillStyle="#fffcf5";ctx.fillRect(0,0,600,300);
 for(let y=58;y<300;y+=52){ctx.fillStyle="#b3c4cb";ctx.fillRect(0,y,600,1);}
 ctx.textAlign="center";ctx.fillStyle="#24436e";ctx.font=(40+i)+"px serif";
 ctx.fillText(["","العلم نور","غراس الأدب","","أحب لغتي","بسم الله الرحمن الرحيم"][i],300,156);
 ctx.font="22px Tahoma";ctx.fillText("نموذج توضيحي",300,255);
 const id="p"+i;photos[id]=canvas.toDataURL("image/jpeg").split(",")[1];
 entries.push({rev:1,code:roster[i].code,status:i===2?"pending":"yes",level:i===4?"مبتدئ":"",group:i===4?"الأحد · ٥ مساءً":"",schedule:"",note:"",files:[{id}]});
}

 return async function(action,r){
   const list=roster.slice(0,admin?6:4).map(s=>{
     let v=entries.find(x=>x.code===s.code);
     if(!v){v={code:s.code,status:"pending",files:[],level:"",group:"",schedule:"",note:"",rev:0};entries.push(v);}
     return {...s,...v,count:v.files.length,own:!admin,canUpload:!admin&&v.status!=="no",canReview:admin&&v.files.length&&v.status!=="no",canGroup:admin&&v.files.length&&v.status==="yes"};
   });
   if(r.op==="list")return {rows:list,groups,admin,review:admin,teachers:["أ. منى","أ. أحمد"],teacher};
   const v=entries.find(x=>x.code===r.code);
   if(r.op==="image")return {image:photos[v.files[r.index].id]};
   if(r.op==="assign")teacher=r.teacher;
   if(r.op==="create"&&r.group.trim()&&!groups.includes(r.group.trim()))groups.push(r.group.trim());
   if(r.op==="family"){v.status=r.status;v.ageNow=r.ageNow;if(v.status!=="yes")v.group="";}
   if(r.op==="review"){
     if(r.group&&!r.level.trim())throw Error("حدّد المستوى أولًا.");
     Object.assign(v,{level:r.level,schedule:r.schedule,group:r.group});
   }
   if(r.op==="upload"){v.note=r.note;r.images.forEach(image=>{const id="test"+Object.keys(photos).length;photos[id]=image;v.files.push({id});});}
   return {ok:true};
 };
}
})();
