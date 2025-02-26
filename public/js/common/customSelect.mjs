export class CustomSelect {
  constructor(element) {
    this.container = element;
    this.select = this.container.querySelector('select');
    this.selectedOption = this.container.querySelector('.selected-option');
    this.optionsContainer = this.container.querySelector('.options-container');
    this.options = this.container.querySelectorAll('.option');
    
    // Detect if we have the new complex structure with text/color elements
    this.hasComplexStructure = this.selectedOption.querySelector('.text') !== null;
    
    // Detect display method (hidden attribute or display style)
    this.usesHiddenAttribute = this.optionsContainer.hasAttribute('hidden');

    const selectedOptionHeight = window.getComputedStyle(this.selectedOption).getPropertyValue('height').replace('px', '');
    this.scrollbar = document.createElement('div');
    this.scrollbar.classList.add('scroll');
    this.scrollbar.style.position = 'absolute';
    this.scrollbar.style.top = `${selectedOptionHeight}px`;
    this.scrollbar.style.right = '2px';
    this.scrollbar.style.width = '3px';
    this.scrollbar.style.background = '#c0c0c0';
    this.scrollbar.style.borderRadius = '3px';
    this.scrollbar.style.zIndex = '1000';
    this.scrollbar.style.transform = `translateY(${selectedOptionHeight + 4}px)`;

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
      if (this.hasComplexStructure) {
        // 복합 구조(text + color)인 경우 처리
        const textElement = this.selectedOption.querySelector('.text');
        const colorElement = this.selectedOption.querySelector('.color');
        
        if (textElement) {
          // 경보레벨용 텍스트 포맷 처리
          if (selectedOption.getAttribute('type') === '1') {
            textElement.textContent = `경보레벨 ${selectedOption.value}`;
          } else {
            textElement.textContent = selectedOption.textContent;
          }
        }
        
        if (colorElement) {
          // 색상 설정
          const color = selectedOption.getAttribute('color');
          if (color) {
            colorElement.style.backgroundColor = color;
          }
        }
      } else {
        // 단순 구조인 경우 텍스트만 설정
        this.selectedOption.textContent = selectedOption.textContent;
      }
      
      // data-value 속성은 두 구조 모두 설정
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
        // 클릭된 요소 또는 부모 요소에서 option 클래스를 가진 요소 찾기
        const optionElement = e.target.closest('.option');
        if (!optionElement) return;
        
        // disabled된 옵션이면 선택 불가
        if (optionElement.classList.contains('disabled')) return;

        const value = optionElement.dataset.value;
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

    window.addEventListener('resize', this.updateScrollbar.bind(this));
  }

  syncWithNativeSelect() {
    // 네이티브 select의 값 변경 시 커스텀 select 업데이트
    this.select.addEventListener('change', () => {
      this.syncSelectedValue();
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

    // 선택된 옵션 업데이트
    this.syncSelectedValue();
  }

  toggleOptions() {
    const isExpanded = this.container.getAttribute('aria-expanded') === 'true';
    this.container.setAttribute('aria-expanded', !isExpanded);
    
    if (this.usesHiddenAttribute) {
      // hidden 속성 사용하는 경우 (기존 구조)
      this.optionsContainer.hidden = isExpanded;
    } else {
      // display 스타일 사용하는 경우 (새 구조)
      // 새 구조에서는 display: flex로 설정해야 함
      this.optionsContainer.style.display = isExpanded ? 'none' : 'flex';
    }
    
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
    
    if (this.usesHiddenAttribute) {
      this.optionsContainer.hidden = true;
    } else {
      this.optionsContainer.style.display = 'none';
    }
    
    this.updateScrollbar();
  }

  updateScrollbar() {
    const contentHeight = this.optionsContainer.scrollHeight; // 전체 콘텐츠 높이
    const visibleHeight = this.optionsContainer.clientHeight; // 보이는 영역의 높이

    // 스크롤바 높이를 비율이 아닌 고정된 픽셀 값으로 계산
    const scrollbarHeight = (visibleHeight / contentHeight) * visibleHeight;

    // 표시 방식에 따라 가시성 확인
    const isVisible = this.usesHiddenAttribute ? 
                     !this.optionsContainer.hidden : 
                     this.optionsContainer.style.display !== 'none';
    
    if (isVisible && contentHeight > visibleHeight) {
      this.scrollbar.style.height = `${scrollbarHeight}px`; // 비율을 픽셀로 변환
      this.scrollbar.style.display = 'block'; // display가 block일 때만 스크롤바 표시
    } else {
      this.scrollbar.style.display = 'none'; // display가 block이 아니면 숨김
    }
  }
}

// 초기화
document.querySelectorAll('.custom-select').forEach(select => {
  new CustomSelect(select);
});