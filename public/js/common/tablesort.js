
document.addEventListener('DOMContentLoaded', () => {
  // 테이블별 초기 상태를 저장할 Map
  const initialStates = new Map();

  const handleSort = (event) => {
    const header = event.currentTarget;
    const table = header.closest('table');
    const columnIndex = Array.from(header.parentElement.children).indexOf(header);
    const currentState = header.getAttribute('sort-state');
  
    // 정렬 상태 순환 (none -> desc -> asc -> none)
    const nextState = currentState === 'none' ? 'desc' :
      currentState === 'desc' ? 'asc' : 'none';
  
    header.setAttribute('sort-state', nextState);
    header.querySelector('.sort-icon').textContent =
      nextState === 'asc' ? ' ▴' :
        nextState === 'desc' ? ' ▾' : '';
  
    const tbody = table.querySelector('tbody');
    let rows;
  
    if (nextState === 'none') {
      // 이 열의 정렬이 해제되었을 때
      const activeHeaders = Array.from(table.querySelectorAll('th[sort-target][sort-state]:not([sort-state="none"])'));
  
      if (activeHeaders.length === 0) {
        // 활성화된 정렬이 없으면 초기 상태로 복원
        const initialRows = initialStates.get(table);
        while (tbody.firstChild) {
          tbody.removeChild(tbody.firstChild);
        }
        initialRows.forEach(row => {
          tbody.appendChild(row.cloneNode(true));
        });
        return;
      }
  
      // 다른 활성화된 정렬이 있으면 그것들만 적용
      rows = Array.from(tbody.querySelectorAll('tr'));
      rows = sortByMultipleColumns(rows, activeHeaders);
    } else {
      // 현재 열을 포함한 모든 활성 정렬 적용
      rows = Array.from(tbody.querySelectorAll('tr'));
      const activeHeaders = Array.from(table.querySelectorAll('th[sort-target][sort-state]:not([sort-state="none"])'));
      rows = sortByMultipleColumns(rows, activeHeaders);
    }
  
    // 정렬된 행을 테이블에 다시 추가
    while (tbody.firstChild) {
      tbody.removeChild(tbody.firstChild);
    }
    rows.forEach(row => tbody.appendChild(row));
  }
  
  const sortByMultipleColumns = (rows, headers) => {
    return rows.sort((rowA, rowB) => {
      for (const header of headers) {
        const columnIndex = Array.from(header.parentElement.children).indexOf(header);
        const direction = header.getAttribute('sort-state');
  
        const cellA = rowA.children[columnIndex].textContent.trim();
        const cellB = rowB.children[columnIndex].textContent.trim();
  
        let comparison;
        // 숫자인 경우 숫자 비교
        if (!isNaN(cellA) && !isNaN(cellB)) {
          comparison = Number(cellA) - Number(cellB);
        } else {
          // 문자열 비교
          comparison = cellA.localeCompare(cellB);
        }
  
        // 내림차순인 경우 비교 결과를 반대로
        if (direction === 'desc') {
          comparison = -comparison;
        }
  
        // 값이 다른 경우에만 결과 반환
        if (comparison !== 0) {
          return comparison;
        }
      }
      return 0;
    });
  }

  // 정렬 가능한 모든 테이블 초기화
  document.querySelectorAll('table[sortable]').forEach(table => {
    // 테이블의 초기 상태 저장
    const tbody = table.querySelector('tbody');
    initialStates.set(table, Array.from(tbody.querySelectorAll('tr')).map(row => row.cloneNode(true)));

    // 정렬 가능한 헤더 초기화
    table.querySelectorAll('th[sort-target]').forEach(header => {
      header.setAttribute('sort-state', 'none');
      header.style.position = 'relative';
      header.innerHTML += '<span class="sort-icon"></span>';
      header.addEventListener('click', handleSort);
    });
  });
});