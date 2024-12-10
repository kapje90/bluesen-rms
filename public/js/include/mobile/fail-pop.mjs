const failPop = document.getElementById('fail-pop');
const failPopOkBtn = document.getElementById('fail-pop-ok-btn');

export const openFailPop = (innerHTML) => {
  const target = failPop.querySelector('.in p');
  target.innerHTML = innerHTML;

  failPop.style.display = 'flex';
};

export const closeFailPop = () => {
  const target = failPop.querySelector('.in p');
  target.innerHTML = '';

  failPop.style.display = 'none';
};

failPopOkBtn.addEventListener('click', closeFailPop);