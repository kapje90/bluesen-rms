export class CustomSelect {
  constructor(element) {
    this.container = element;
    this.select = this.container.querySelector('select');
    this.selectedOption = this.container.querySelector('.selected-option');
    this.optionsContainer = this.container.querySelector('.options-container');
    this.options = this.container.querySelectorAll('.option');

    const selectedOptionHeight = window.getComputedStyle(this.selectedOption).getPropertyValue('height').replace('px', '');
    this.scrollbar = document.createElement('div');
    this.scrollbar.classList.add('scroll');
    this.scrollbar.style.position = 'absolute';
    this.scrollbar.style.top = `${selectedOptionHeight}px`;
    this.scrollbar.style.right = '2px'; // 살짝 안쪽으로 위치
    this.scrollbar.style.width = '3px'; // 스크롤바 너비
    this.scrollbar.style.background = '#c0c0c0';
    this.scrollbar.style.borderRadius = '3px';
    this.scrollbar.style.zIndex = '1000'; // 다른 요소 위에 표시
    this.scrollbar.style.transform = `translateY(${selectedOptionHeight + 4}px)`; // margin-top 고려

    // 부모 컨테이너 설정
    this.optionsContainer.parentElement.appendChild(this.scrollbar);

    // value 변경 감지를 위한 프록시 설정
    const originalValueDescriptor = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
    Object.defineProperty(this.select, 'value', {
      get: originalValueDescriptor.get,
      set: (value) => {
        originalValueDescriptor.set.call(this.select, value);
        this.syncSelectedValue();
      }
    });

    this.setupEventListeners();
    this.syncWithNativeSelect();
    this.setupMutationObserver();

    // 초기 상태 동기화
    this.syncDisabledState();
    this.syncOptionsState();
    this.updateScrollbar();
  }

  setupMutationObserver() {
    // select 요소의 속성 변경 감지
    this.selectObserver = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.type === 'attributes') {
          if (mutation.attributeName === 'disabled') {
            this.syncDisabledState();
          } else if (mutation.attributeName === 'value') {
            this.syncSelectedValue();
          }
        }
      });
    });

    // select 내부 option 요소들의 변경 감지
    this.optionsObserver = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.type === 'attributes' && mutation.attributeName === 'disabled') {
          this.syncOptionsState();
        }
      });
    });

    // 옵저버 시작
    this.selectObserver.observe(this.select, {
      attributes: true,
      attributeFilter: ['disabled', 'value']
    });
    Array.from(this.select.options).forEach(option => {
      this.optionsObserver.observe(option, { attributes: true });
    });
  }

  syncSelectedValue() {
    const selectedOption = this.select.options[this.select.selectedIndex];
    if (selectedOption) {
      this.selectedOption.textContent = selectedOption.textContent;
      this.selectedOption.dataset.value = selectedOption.value;
    }
  }

  syncDisabledState() {
    const isDisabled = this.select.disabled;
    this.container.classList.toggle('disabled', isDisabled);

    // disabled 상태일 때는 클릭 이벤트 방지
    if (isDisabled) {
      this.closeOptions();
    }
  }

  syncOptionsState() {
    // 네이티브 select의 각 option의 disabled 상태를 커스텀 옵션에 반영
    Array.from(this.select.options).forEach((option, index) => {
      const customOption = this.options[index];
      if (customOption) {
        customOption.classList.toggle('disabled', option.disabled);
      }
    });
  }

  setupEventListeners() {
    // 커스텀 select 클릭 이벤트
    this.container.addEventListener('click', (e) => {
      // disabled 상태면 이벤트 무시
      if (this.select.disabled) return;

      if (!this.optionsContainer.contains(e.target)) {
        this.toggleOptions();
      }
    });

    this.optionsContainer.addEventListener('scroll', () => {
      const contentHeight = this.optionsContainer.scrollHeight - this.optionsContainer.clientHeight;
      const scrollRatio = this.optionsContainer.scrollTop / contentHeight;
      this.scrollbar.style.top = `${this.selectedOption.clientHeight + scrollRatio * (this.optionsContainer.clientHeight - this.scrollbar.offsetHeight)}px`;
    });

    // 옵션 선택 이벤트
    this.options.forEach(option => {
      option.addEventListener('click', (e) => {
        // disabled된 옵션이면 선택 불가
        if (option.classList.contains('disabled')) return;

        const value = e.target.dataset.value;
        this.setValue(value);
        this.closeOptions();

        // 네이티브 select의 change 이벤트 발생
        const event = new Event('change', { bubbles: true });
        this.select.dispatchEvent(event);
      });
    });

    // 외부 클릭 시 옵션 닫기
    document.addEventListener('click', (e) => {
      if (!this.container.contains(e.target)) {
        this.closeOptions();
      }
    });

    window.addEventListener('resize', this.updateScrollbar);
  }

  syncWithNativeSelect() {
    // 네이티브 select의 값 변경 시 커스텀 select 업데이트
    this.select.addEventListener('change', () => {
      const selectedOption = this.select.options[this.select.selectedIndex];
      this.selectedOption.textContent = selectedOption.textContent;
      this.selectedOption.dataset.value = selectedOption.value;
    });
  }

  setValue(value) {
    const prevValue = this.select.value;

    // 히든 select의 값 변경
    this.select.value = value;

    // 값이 실제로 변경되었을 때만 이벤트 발생
    if (prevValue !== value) {
      // change 이벤트 발생
      const event = new Event('change', { bubbles: true });
      this.select.dispatchEvent(event);
    }

    // 선택된 옵션 텍스트 업데이트
    const selectedOption = Array.from(this.select.options)
      .find(option => option.value === value);

    if (selectedOption) {
      this.selectedOption.textContent = selectedOption.textContent;
      this.selectedOption.dataset.value = value;
    }
  }

  toggleOptions() {
    const isExpanded = this.container.getAttribute('aria-expanded') === 'true';
    this.container.setAttribute('aria-expanded', !isExpanded);
    this.optionsContainer.hidden = isExpanded;
    this.updateScrollbar();
    if (!isExpanded) {
      if ('scrollBehavior' in document.documentElement.style) {
        this.optionsContainer.scrollIntoView({
          behavior: 'smooth',
          block: 'center'
        });
      } else {
        window.scrollTo({
          top: this.optionsContainer.offsetTop - 20,
          left: 0
        });
      }
    }
  }

  closeOptions() {
    this.container.setAttribute('aria-expanded', 'false');
    this.optionsContainer.hidden = true;
    this.updateScrollbar();
  }

  updateScrollbar() {
    const contentHeight = this.optionsContainer.scrollHeight; // 전체 콘텐츠 높이
    const visibleHeight = this.optionsContainer.clientHeight; // 보이는 영역의 높이

    // 스크롤바 높이를 비율이 아닌 고정된 픽셀 값으로 계산
    const scrollbarHeight = (visibleHeight / contentHeight) * visibleHeight;

    if (!this.optionsContainer.hidden && contentHeight > visibleHeight) {
      this.scrollbar.style.height = `${scrollbarHeight}px`; // 비율을 픽셀로 변환
      this.scrollbar.style.display = 'block'; // display가 block일 때만 스크롤바 표시
    } else {
      this.scrollbar.style.display = 'none'; // display가 block이 아니면 숨김
    }
  };
}

// 초기화
document.querySelectorAll('.custom-select').forEach(select => {
  new CustomSelect(select);
});