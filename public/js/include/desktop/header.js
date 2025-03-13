document.addEventListener('DOMContentLoaded', (e) => {
  const headerLogoutBtn = document.getElementById('header-logout-btn');
  headerLogoutBtn.addEventListener('click', (e) => {
    e.preventDefault();

    if (!confirm('로그아웃 하시겠습니꺄?')) return;

    const url = '/api/auth/logout';

    fetch(url, {
      method: 'POST',
    })
      .then(response => response.json())
      .then(data => {
        console.log(["CTR_AUTH_LOGOUT_001", "ERR_SRV_AUTH_006"].includes(data.code));
        if (["CTR_AUTH_LOGOUT_001", "ERR_SRV_AUTH_006"].includes(data.code)) {
          Object.keys(window.sessionStorage).forEach(key => window.sessionStorage.removeItem(key));
          window.location.href = '/login';
        }

      })
      .catch(error => {
        alert('로그아웃을 완료할 수 없습니다.<br>잠시 후 다시 시도해 주세요. 문제가 계속되면 고객센터에 문의해 주세요.');
        console.error('Login failed:', error);
      });
  });

  const DraggableElement = {
    element: null,
    isDragging: false,
    offsetX: 0,
    offsetY: 0,
    topBoundary: 0,

    init(selector) {
      // 초기 요소들에 대한 드래그 기능 적용
      document.querySelectorAll(selector).forEach(element => {
        this.attachDragEvents(element);
      });

      // MutationObserver 설정
      const observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
          mutation.addedNodes.forEach((node) => {
            if (node.nodeType === 1) { // Element 노드인 경우만
              // 새로 추가된 요소가 팝업이거나 팝업을 포함하고 있는지 확인
              const popups = node.matches(selector) ? [node] : node.querySelectorAll(selector);
              popups.forEach(popup => {
                this.attachDragEvents(popup);
              });
            }
          });
        });
      });

      // document.body를 관찰 대상으로 설정
      observer.observe(document.body, {
        childList: true,
        subtree: true
      });

      // 윈도우 밖으로 마우스가 나갈 때의 이벤트 추가
      window.addEventListener('mouseleave', this.onMouseLeave.bind(this));
      // 브라우저에서 drag가 취소될 때의 이벤트 추가
      window.addEventListener('dragend', this.onDragEnd.bind(this));
    },

    attachDragEvents(element) {
      // 이미 드래그 이벤트가 적용된 요소는 건너뛰기
      const elementHeader = element.querySelector('.top_cont .title_zone');
      if (elementHeader.dataset.draggable) return;

      elementHeader.dataset.draggable = 'true';
      elementHeader.style.cursor = 'grab';

      // mousedown 이벤트 핸들러 수정
      elementHeader.addEventListener('mousedown', (e) => {
        // 클릭된 요소나 그 부모 요소 중 입력 요소인지 확인
        if (this.isInputElement(e.target)) {
          return;
        }

        this.element = element;
        this.onMouseDown(e);
      });

      // touchstart 이벤트 핸들러 수정
      elementHeader.addEventListener('touchstart', (e) => {
        if (this.isInputElement(e.target)) {
          return;
        }

        this.element = element;
        this.onTouchStart(e);
      }, { passive: false });
    },

    // 입력 요소인지 확인하는 헬퍼 메서드 추가
    isInputElement(element) {
      // 입력 요소 태그 목록
      const inputTags = ['INPUT', 'TEXTAREA', 'SELECT'];

      // 현재 요소가 입력 요소인지 확인
      if (inputTags.includes(element.tagName)) {
        return true;
      }

      // contenteditable 속성을 가진 요소 확인
      if (element.getAttribute('contenteditable') === 'true') {
        return true;
      }

      return false;
    },

    onMouseDown(e) {
      this.startDragging(e.clientX, e.clientY);
      document.addEventListener('mousemove', this.onMouseMove);
      document.addEventListener('mouseup', this.onMouseUp);
    },

    onMouseMove: (e) => {
      DraggableElement.updatePosition(e.clientX, e.clientY);
    },

    onMouseUp() {
      DraggableElement.stopDragging();
      document.removeEventListener('mousemove', DraggableElement.onMouseMove);
      document.removeEventListener('mouseup', DraggableElement.onMouseUp);
    },

    onTouchStart(e) {
      if (e.touches.length > 1) return;
      this.startDragging(e.touches[0].clientX, e.touches[0].clientY);
      document.addEventListener('touchmove', this.onTouchMove, { passive: false });
      document.addEventListener('touchend', this.onTouchEnd);
    },

    onTouchMove(e) {
      if (e.touches.length > 1) return;
      DraggableElement.updatePosition(e.touches[0].clientX, e.touches[0].clientY);
    },

    onTouchEnd() {
      DraggableElement.stopDragging();
      document.removeEventListener('touchmove', DraggableElement.onTouchMove);
      document.removeEventListener('touchend', DraggableElement.onTouchEnd);
    },

    startDragging(clientX, clientY) {
      if (!this.element) return;

      // 혹시 모를 이전 상태 정리
      this.forceStopDragging();

      this.isDragging = true;
      const rect = this.element.getBoundingClientRect();
      this.offsetX = clientX - rect.left;
      this.offsetY = clientY - rect.top;
      const elementHeader = this.element.querySelector('.top_cont .title_zone');
      if (elementHeader) elementHeader.style.cursor = 'grabbing';
      this.element.style.transition = '';
    },

    stopDragging() {
      this.forceStopDragging();
    },

    updatePosition(clientX, clientY) {
      if (!this.isDragging || !this.element) return;

      const { innerWidth: parentWidth, innerHeight: parentHeight } = window;
      const elementWidth = this.element.offsetWidth;
      const elementHeight = this.element.offsetHeight;

      let x = clientX - this.offsetX;
      let y = clientY - this.offsetY;

      // 화면 경계 제한
      x = Math.max(0, Math.min(x, parentWidth - elementWidth));
      y = Math.max(this.topBoundary, Math.min(y, parentHeight - elementHeight));

      this.element.style.left = `${x}px`;
      this.element.style.top = `${y}px`;
      this.element.style.transform = 'none';
    },

    onMouseLeave() {
      if (this.isDragging) {
        this.forceStopDragging();
      }
    },

    onDragEnd() {
      if (this.isDragging) {
        this.forceStopDragging();
      }
    },

    forceStopDragging() {
      this.isDragging = false;
      if (this.element) {
        const elementHeader = this.element.querySelector('.top_cont .title_zone');
        if (elementHeader) elementHeader.style.cursor = 'grab';
        this.element.style.transition = 'top 0.3s ease, left 0.3s ease';
      }

      // 모든 관련 이벤트 리스너 제거
      document.removeEventListener('mousemove', this.onMouseMove);
      document.removeEventListener('mouseup', this.onMouseUp);
      document.removeEventListener('touchmove', this.onTouchMove);
      document.removeEventListener('touchend', this.onTouchEnd);
    },
  };

  // header.js에서 한 번만 초기화
  DraggableElement.init('.layer_popup > .in');
});