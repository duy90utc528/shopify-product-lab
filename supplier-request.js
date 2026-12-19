(() => {
'use strict';

function open({product='',specification='',zip='',reference=''}){
 const dialog=document.createElement('dialog');
 dialog.id='supplier-request';
 dialog.setAttribute('aria-labelledby','supplier-request-title');
 dialog.innerHTML=`
  <h2 id="supplier-request-title" tabindex="-1" autofocus>Bản hỏi giá nhà cung cấp</h2>
  <p>Dùng cùng cấu hình và ZIP khi hỏi nhiều nguồn. Có thể chỉnh bản hỏi giá trước khi sao chép.</p>
  <form method="dialog">
   <label>Tên sản phẩm<input name="product" maxlength="250" required></label>
   <label>Cấu hình cần báo giá<input name="specification" maxlength="220" required></label>
   <label>ZIP giao hàng tại Mỹ<input name="zip" maxlength="5" inputmode="numeric" pattern="[0-9]{5}" autocomplete="off" required></label>
   <div class="tools"><button type="submit" class="primary">Tạo bản hỏi giá</button></div>
   <label hidden>Bản hỏi giá tiếng Anh<textarea name="draft" lang="en" rows="10"></textarea></label>
   <p role="status"></p>
   <div class="tools foot">
    <button type="button" data-copy class="soft" disabled>Sao chép bản hỏi giá</button>
    <button type="button" data-close>Đóng</button>
   </div>
  </form>`;
 const form=dialog.querySelector('form');
 const fields=form.elements;
 const productInput=fields.namedItem('product'),specInput=fields.namedItem('specification'),zipInput=fields.namedItem('zip');
 const draft=fields.namedItem('draft');
 const copy=dialog.querySelector('[data-copy]');
 const status=dialog.querySelector('[role="status"]');
 productInput.value=product;
 specInput.value=specification;
 zipInput.value=zip;
 let current=false;

 form.addEventListener('submit',event=>{
  event.preventDefault();
  const text=OpportunityCore.supplierQuoteRequest({product:productInput.value,specification:specInput.value,zip:zipInput.value,reference});
  if(!text){
   status.textContent='Điền tên sản phẩm, cấu hình và ZIP gồm 5 chữ số.';
   return;
  }
  draft.value=text;
  draft.parentElement.hidden=false;
  current=true;
  copy.disabled=false;
  status.textContent='Bản hỏi giá đã sẵn sàng để soát lại và sao chép.';
  draft.focus();
 });
 form.addEventListener('input',event=>{
  if(event.target!==draft){
   current=false;
   if(!draft.parentElement.hidden)status.textContent='Phạm vi đã đổi. Tạo lại bản hỏi giá để cập nhật.';
  }else if(current){
   status.textContent='';
  }
  copy.disabled=!current||!draft.value.trim();
 });
 copy.addEventListener('click',async()=>{
  const value=draft.value;
  try{
   await navigator.clipboard.writeText(value);
   if(dialog.open&&current&&draft.value===value)status.textContent='Đã sao chép bản hỏi giá.';
  }catch{
   if(!dialog.open||!current||draft.value!==value)return;
   draft.focus();
   draft.select();
   status.textContent='Nội dung đã được chọn. Sao chép bằng Ctrl+C hoặc menu của trình duyệt.';
  }
 });
 dialog.querySelector('[data-close]').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 document.body.append(dialog);
 dialog.showModal();
}

window.SupplierRequest={open};
})();
