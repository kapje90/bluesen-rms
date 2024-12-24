document.addEventListener('DOMContentLoaded', () => {
  // 테이블별 초기 순서를 저장할 Map
  const initialOrders = new Map();

  const handleSort = (event) => {
    const header = event.currentTarget;
    const table = header.closest('table');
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
        // 초기 순서로 복원
        const initialOrder = initialOrders.get(table);
        rows.sort((a, b) => initialOrder.indexOf(a) - initialOrder.indexOf(b));
      } else {
        // 다른 활성화된 정렬 적용
        rows.sort((a, b) => compareRows(a, b, activeHeaders));
      }
    } else {
      // 현재 열을 포함한 모든 활성 정렬 적용
      const activeHeaders = Array.from(table.querySelectorAll('th[sort-target][sort-state]:not([sort-state="none"])'));
      rows.sort((a, b) => compareRows(a, b, activeHeaders));
    }
  
    // DOM 요소를 재사용하면서 순서만 변경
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

  // 테이블 초기화
  document.querySelectorAll('table[sortable]').forEach(table => {
    // 초기 순서 저장 (DOM 요소 자체를 참조로 저장)
    const tbody = table.querySelector('tbody');
    initialOrders.set(table, Array.from(tbody.children));

    // 정렬 가능한 헤더 초기화
    table.querySelectorAll('th[sort-target]').forEach(header => {
      header.setAttribute('sort-state', 'none');
      header.style.position = 'relative';
      header.innerHTML += '<span class="sort-icon"></span>';
      header.addEventListener('click', handleSort);
    });
  });
});