export class RapidClickDetector {
  constructor(element, clickCount = 5, timeWindow = 1000) {
    this.element = element;
    this.requiredClicks = clickCount;
    this.timeWindow = timeWindow;
    this.clicks = [];

    // 이벤트 바인딩
    this.handleClick = this.handleClick.bind(this);
    this.element.addEventListener('click', this.handleClick);
  }

  handleClick() {
    const now = Date.now();
    this.clicks.push(now);

    // 오래된 클릭 기록 제거 (timeWindow 밖의 클릭)
    const cutoffTime = now - this.timeWindow;
    this.clicks = this.clicks.filter(clickTime => clickTime > cutoffTime);

    // 필요한 클릭 수에 도달했는지 체크
    if (this.clicks.length >= this.requiredClicks) {
      // 커스텀 이벤트 발생
      const event = new CustomEvent('rapidclick', {
        detail: {
          clickCount: this.clicks.length,
          timeTaken: now - this.clicks[0]
        }
      });
      this.element.dispatchEvent(event);

      // 클릭 기록 초기화
      this.clicks = [];
    }
  }

  // 클린업 메서드
  destroy() {
    this.element.removeEventListener('click', this.handleClick);
    this.clicks = [];
  }
}