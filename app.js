(function(){
  var V=window.VIDEOS||{};
  function fileId(u){var m=String(u).match(/[-\w]{25,}/);return m?m[0]:"";}
  document.querySelectorAll('.vid').forEach(function(box){
    var id=fileId(V[box.dataset.n]||"");
    if(id){
      box.innerHTML='<iframe src="https://drive.google.com/file/d/'+id+'/preview" allow="autoplay; fullscreen" allowfullscreen style="width:100%;height:100%;border:0"></iframe>';
      return;
    }
    var inp=box.querySelector('input'); if(!inp) return;
    inp.addEventListener('change',function(){
      var f=inp.files[0]; if(!f) return;
      var v=document.createElement('video'); v.controls=true; v.src=URL.createObjectURL(f);
      box.innerHTML=''; box.appendChild(v);
    });
  });
})();
