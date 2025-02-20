const failPopTemplate = document.getElementById('fail-pop-template').cloneNode(true);

export const openFailPop = (innerHTML, showFail = false, isWarning = false) => {
  const failPop = failPopTemplate.cloneNode(true);
  const failPopOkBtn = failPop.querySelector('button[key="fail-pop-ok-btn"]');
  const failPopFailBtn = failPop.querySelector('button[key="fail-pop-fail-btn"]');

  failPop.removeAttribute('id');

  const target = failPop.querySelector('.in p');
  target.innerHTML = innerHTML;

  if (isWarning)
    failPop.classList.add('warning');
  failPop.style.display = 'flex';
  failPopFailBtn.style.display = showFail ? 'block' : 'none';

  document.body.appendChild(failPop);

  const cleanup = () => {
    failPopOkBtn.removeEventListener('click', handleOk);
    failPopFailBtn.removeEventListener('click', handleFail);
    failPop.remove();
  };

  const handleOk = () => {
    cleanup();
    resolveMain(true);
  };

  const handleFail = () => {
    cleanup();
    resolveMain(false);
  };

  let resolveMain;
  const mainPromise = new Promise(resolve => {
    resolveMain = resolve;
  });

  failPopOkBtn.addEventListener('click', handleOk);
  failPopFailBtn.addEventListener('click', handleFail);

  return mainPromise;
};