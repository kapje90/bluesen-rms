const loadingWrap = document.getElementById('loading-wrap');
const loadingWrapText = loadingWrap.querySelector('.in p');
export const loadingWrapCloseBtn = document.getElementById('loading-wrap-close-btn');

document.addEventListener('DOMContentLoaded', () => {
  loadingWrapCloseBtn.addEventListener('click', (e) => {
    loadingWrap.style.display = 'none';
  });
});

export const openLoading = (text = '', btnText='취소') => {
  loadingWrapText.textContent = text;
  loadingWrapCloseBtn.textContent = btnText;
  loadingWrap.style.display = 'flex';
};

export const closeLoading = () => {
  loadingWrapText.textContent = '';
  loadingWrap.style.display = 'none';
  loadingWrapCloseBtn.textContent = '취소';
};