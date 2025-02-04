document.addEventListener('DOMContentLoaded', () => {
  // 테이블별 초기 순서를 저장할 Map
  const initialOrders = new Map();

  // URL 쿼리 파라미터 처리를 위한 유틸리티 함수들
  const updateUrlQuery = (key, value) => {
    const url = new URL(window.location.href);
    if (value === null) {
      url.searchParams.delete(key);
    } else {
      url.searchParams.set(key, value);
    }
    return url;
  };

  const handleSort = (event) => {
    const header = event.currentTarget;
    const table = header.closest('table');
    const queryTarget = header.getAttribute('sort-target-query');

    // sort-target-query가 있는 경우 이를 우선 처리
    if (queryTarget) {
      const currentState = header.getAttribute('sort-state');
      const nextState = currentState === 'none' ? 'desc' :
        currentState === 'desc' ? 'asc' : 'none';

      // 모든 헤더의 정렬 상태와 아이콘 초기화
      table.querySelectorAll('th[sort-target-query]').forEach(h => {
        if (h !== header) {
          h.setAttribute('sort-state', 'none');
          h.querySelector('.sort-icon').textContent = '';
        }
      });

      // 현재 헤더 상태 업데이트
      header.setAttribute('sort-state', nextState);
      header.querySelector('.sort-icon').textContent =
        nextState === 'asc' ? ' ▴' :
          nextState === 'desc' ? ' ▾' : '';

      // URL 업데이트 및 페이지 리로드
      const url = updateUrlQuery(queryTarget, nextState === 'none' ? null : nextState);
      document.body.style.cursor = 'wait';
      window.location.href = url.toString();
      return;
    }

    // 기존 클라이언트 사이드 정렬 로직
    const columnIndex = Array.from(header.parentElement.children).indexOf(header);
    const currentState = header.getAttribute('sort-state');

    const nextState = currentState === 'none' ? 'desc' :
      currentState === 'desc' ? 'asc' : 'none';

    header.setAttribute('sort-state', nextState);
    header.querySelector('.sort-icon').textContent =
      nextState === 'asc' ? ' ▴' :
        nextState === 'desc' ? ' ▾' : '';

    const tbody = table.querySelector('tbody');
    const rows = Array.from(tbody.children);

    if (nextState === 'none') {
      const activeHeaders = Array.from(table.querySelectorAll('th[sort-target][sort-state]:not([sort-state="none"])'));

      if (activeHeaders.length === 0) {
        const initialOrder = initialOrders.get(table);
        rows.sort((a, b) => initialOrder.indexOf(a) - initialOrder.indexOf(b));
      } else {
        rows.sort((a, b) => compareRows(a, b, activeHeaders));
      }
    } else {
      const activeHeaders = Array.from(table.querySelectorAll('th[sort-target][sort-state]:not([sort-state="none"])'));
      rows.sort((a, b) => compareRows(a, b, activeHeaders));
    }

    rows.forEach(row => tbody.appendChild(row));
  };

  const compareRows = (rowA, rowB, headers) => {
    for (const header of headers) {
      const columnIndex = Array.from(header.parentElement.children).indexOf(header);
      const direction = header.getAttribute('sort-state');

      const cellA = rowA.children[columnIndex].textContent.trim();
      const cellB = rowB.children[columnIndex].textContent.trim();

      let comparison;
      if (!isNaN(cellA) && !isNaN(cellB)) {
        comparison = Number(cellA) - Number(cellB);
      } else {
        comparison = cellA.localeCompare(cellB);
      }

      if (direction === 'desc') {
        comparison = -comparison;
      }

      if (comparison !== 0) {
        return comparison;
      }
    }
    return 0;
  };

  // 테이블 초기화 시 URL 쿼리 파라미터 반영
  document.querySelectorAll('table[sortable]').forEach(table => {
    // 초기 순서 저장
    const tbody = table.querySelector('tbody');
    initialOrders.set(table, Array.from(tbody.children));

    // 정렬 가능한 헤더 초기화
    table.querySelectorAll('th[sort-target], th[sort-target-query]').forEach(header => {
      const queryTarget = header.getAttribute('sort-target-query');

      // URL에서 현재 정렬 상태 확인
      let initialState = 'none';
      if (queryTarget) {
        const url = new URL(window.location.href);
        const sortValue = url.searchParams.get(queryTarget);
        if (sortValue === 'asc' || sortValue === 'desc') {
          initialState = sortValue;
        }
      }

      header.setAttribute('sort-state', initialState);
      header.style.position = 'relative';
      header.style.cursor = 'pointer';
      header.innerHTML += '<span class="sort-icon">' +
        (initialState === 'asc' ? ' ▴' :
          initialState === 'desc' ? ' ▾' : '') +
        '</span>';
      header.addEventListener('click', handleSort);
    });
  });
});