const failPopTemplate = document.getElementById('fail-pop-template').cloneNode(true);

export const openFailPop = (innerHTML, showFail = false) => {
  const failPop = failPopTemplate.cloneNode(true);
  const failPopOkBtn = failPop.querySelector('button[key="fail-pop-ok-btn"]');
  const failPopFailBtn = failPop.querySelector('button[key="fail-pop-fail-btn"]');
  let currentPromise = null;
  let currentResolve = null;

  failPop.removeAttribute('id');

  const target = failPop.querySelector('.in p');
  target.innerHTML = innerHTML;

  failPop.style.display = 'flex';
  failPopFailBtn.style.display = showFail ? 'block' : 'none';

  document.body.appendChild(failPop);

  return new Promise(resolve => {
    currentResolve = resolve;
    currentPromise = Promise.race([
      // 확인 버튼 클릭
      new Promise(r => {
        failPopOkBtn.addEventListener('click', (e) => {
          failPop.remove();
          r(true);
        });
      }),
      new Promise(r => {
        failPopFailBtn.addEventListener('click', (e) => {
          failPop.remove();
          r(false);
        });
      })
    ]).finally(() => {
      currentPromise = null;
      currentResolve = null;
    });

    return currentPromise;
  });
};