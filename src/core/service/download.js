const ExcelJS = require('exceljs');
const { stringify } = require('csv-stringify');

const { dataTransformer } = require('../../utils/data');
const logger = require('../../../logger');
const errors = require('../../utils/response/errors');

const ERROR_CODES = {
  UNEXPETED_ERROR: new errors.InternalServerError(
    "ERR_SRV_DWN_001",
    "Unexpected error"
  )
};


class DownloadService {
  /**
   * 파일명에 타임스탬프 추가
   * @param {string} baseName - 기본 파일명
   * @param {string} extension - 확장자 (예: 'xlsx')
   * @returns {string} 타임스탬프가 추가된 파일명
   */
  getTimestampedFileName(baseName, extension) {
    const timestamp = dataTransformer._utils.getFileNameTimestamp();
    return `${timestamp} ${baseName}.${extension}`;
  }

  /**
   * 스트림 방식으로 Excel 다운로드
   * @param {Object} options
   * @param {AsyncGenerator<Array>} options.dataIterator - 데이터 제공 비동기 제너레이터
   * @param {Object} options.schema - 데이터 스키마
   * @param {string} options.fileName - 파일명
   * @param {Response} options.res - Express Response 객체
   * @param {Object} options.keyToDescription - 키-설명 매핑
   * @param {string} options.sheetName - 시트 이름 (기본값: '데이터')
   * @param {Object} options.styleCallbacks - 스타일 적용 콜백 함수
   * @param {Function} options.styleCallbacks.row - 행 스타일 결정 콜백 (row, rowIndex) => style
   * @param {Function} options.styleCallbacks.column - 열 스타일 결정 콜백 (col, colIndex) => style
   * @param {Function} options.styleCallbacks.cell - 셀 스타일 결정 콜백 (cellValue, rowIndex, colIndex, rowData) => style
   * @param {Object} options.comments - 셀 메모 설정
   * @param {Object} options.comments.fieldMappings - 필드 간 메모 매핑 {targetField: commentField} 형태
   * @returns {Promise<void>}
   */
  async downloadExcelStream({
    dataIterator,
    schema,
    fileName = 'download',
    res,
    keyToDescription = null,
    sheetName = '데이터',
    styleCallbacks = {
      row: null,
      column: null,
      cell: null
    },
    comments = {
      fieldMappings: {} // 예: { 'alarm_type': 'extra_info' }
    }
  }) {
    const fullFileName = this.getTimestampedFileName(fileName, 'xlsx');

    try {
      const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
        stream: res,
        useStyles: true,
        useSharedStrings: true
      });

      const worksheet = workbook.addWorksheet(sheetName);

      // 필드 정의에서 bit 타입과 메모로만 사용할 필드 제외
      const commentFields = new Set(Object.values(comments.fieldMappings));
      const filteredSchema = {};
      for (const key in schema) {
        const fieldDef = schema[key];
        const type = typeof fieldDef === 'object' ? fieldDef.type : fieldDef;

        // bit 타입이거나 메모로만 사용할 필드라면 스키마에서 제외
        if (type !== 'bit' && !commentFields.has(key)) {
          filteredSchema[key] = fieldDef;
        }
      }

      // 헤더 설정
      const headers = Object.keys(filteredSchema).map(key => {
        const headerName = keyToDescription && keyToDescription[key] ? keyToDescription[key] : key;
        return {
          header: headerName,
          key,
          width: 20
        };
      });

      worksheet.columns = headers;

      // 열 스타일 콜백 적용
      if (styleCallbacks.column) {
        headers.forEach((header, index) => {
          const colIndex = index + 1;
          const style = styleCallbacks.column(header.key, colIndex);
          if (style) {
            const column = worksheet.getColumn(colIndex);
            Object.assign(column, style);
          }
        });
      }

      // 헤더 스타일 적용
      const headerRow = worksheet.getRow(1);
      headerRow.font = { bold: true };
      // headerRow.fill = {
      //   type: 'pattern',
      //   pattern: 'solid',
      //   fgColor: { argb: 'FF9BC2E6' }
      // };
      headerRow.alignment = { horizontal: 'center' };

      headerRow.commit();

      // 컬럼 형식 설정
      Object.keys(filteredSchema).forEach((key, index) => {
        const colType = typeof filteredSchema[key] === 'object' ? filteredSchema[key].type : filteredSchema[key];
        const colIndex = index + 1;

        if (colType === 'date') {
          worksheet.getColumn(colIndex).numFmt = 'yyyy-mm-dd';
        }
      });

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename=${encodeURIComponent(fullFileName)}`);

      // 데이터 청크 단위로 처리
      let rowCount = 1; // 헤더 행 이후부터
      for await (const chunk of dataIterator) {
        for (const row of chunk) {
          const transformedRow = dataTransformer.transformRow(row, filteredSchema, 'xlsx');
          const excelRow = worksheet.addRow(transformedRow);
          const rowIndex = rowCount + 1; // +1은 헤더 때문에

          // 행 스타일 콜백 적용
          if (styleCallbacks.row) {
            const rowStyle = styleCallbacks.row(row, rowIndex);
            if (rowStyle) {
              Object.assign(excelRow, rowStyle);
            }
          }

          // 셀 스타일 및 메모 적용
          headers.forEach((header, colIndex) => {
            const cell = excelRow.getCell(colIndex + 1);
            const cellValue = transformedRow[header.key];

            // 셀 스타일 콜백 적용
            if (styleCallbacks.cell) {
              const cellStyle = styleCallbacks.cell(cellValue, rowIndex, colIndex + 1, row);
              if (cellStyle) {
                Object.assign(cell, cellStyle);
              }
            }

            // 셀 메모 적용 (필드 매핑 기반)
            for (const [targetField, commentField] of Object.entries(comments.fieldMappings)) {
              if (header.key === targetField && row[commentField]) {
                let commentText;

                // 메모 값이 객체나 배열인 경우 JSON 문자열로 변환
                if (typeof row[commentField] === 'object') {
                  commentText = JSON.stringify(row[commentField], null, 2);
                } else {
                  commentText = String(row[commentField]);
                }

                cell.note = {
                  texts: [{ text: commentText }],
                };
              }
            }
          });

          excelRow.commit();
          rowCount++;
        }

        // 주기적으로 데이터 플러시
        if (rowCount % 1000 === 0) {
          await worksheet.commit();
        }
      }

      await worksheet.commit();
      await workbook.commit();
    } catch (error) {
      logger.error('DownloadService.downloadExcelStream:', error);
      throw ERROR_CODES.UNEXPETED_ERROR;
    }
  }

  /**
   * 스트림 방식으로 CSV 다운로드
   * @param {Object} options
   * @param {AsyncGenerator<Array>} options.dataIterator - 데이터 제공 비동기 제너레이터
   * @param {Object} options.schema - 데이터 스키마
   * @param {string} options.fileName - 파일명
   * @param {Response} options.res - Express Response 객체
   * @param {Object} options.keyToDescription - 키-설명 매핑
   * @returns {Promise<void>}
   */
  async downloadCSVStream({
    dataIterator,
    schema,
    fileName = 'download',
    res,
    keyToDescription = null
  }) {
    const fullFileName = this.getTimestampedFileName(fileName, 'csv');

    try {
      // 필드 정의에서 bit 타입 제외
      const filteredSchema = {};
      for (const key in schema) {
        const fieldDef = schema[key];
        const type = typeof fieldDef === 'object' ? fieldDef.type : fieldDef;

        if (type !== 'bit') {
          filteredSchema[key] = fieldDef;
        }
      }

      // CSV 옵션 설정
      let csvOptions = { header: true, columns: Object.keys(filteredSchema) };
      if (keyToDescription) {
        const columns = Object.keys(filteredSchema).map(key =>
          keyToDescription[key] || key
        );
        csvOptions.columns = columns;
      }

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename=${encodeURIComponent(fullFileName)}`);

      // UTF-8 BOM 추가
      res.write('\ufeff');

      // 스트리밍 구현을 위한 Transform 스트림 생성
      const stringifier = stringify(csvOptions);
      stringifier.pipe(res);

      // 헤더가 이미 작성되었으므로 헤더 옵션 제거
      delete csvOptions.header;

      // 데이터 청크 단위로 처리
      for await (const chunk of dataIterator) {
        const transformedChunk = chunk.map(row => {
          const transformedRow = dataTransformer.transformRow(row, filteredSchema, 'csv');
          return keyToDescription ? dataTransformer.translateKeys([transformedRow], keyToDescription)[0] : transformedRow;
        });

        for (const row of transformedChunk) {
          stringifier.write(row);
        }
      }

      stringifier.end();
    } catch (error) {
      logger.error('DownloadService.downloadCSVStream:', error);
      throw ERROR_CODES.UNEXPETED_ERROR;
    }
  }

  /**
   * 스트림 방식으로 JSON 다운로드
   * @param {Object} options
   * @param {AsyncGenerator<Array>} options.dataIterator - 데이터 제공 비동기 제너레이터
   * @param {Object} options.schema - 데이터 스키마
   * @param {string} options.fileName - 파일명
   * @param {Response} options.res - Express Response 객체
   * @param {Object} options.keyToDescription - 키-설명 매핑
   * @param {boolean} options.pretty - 포맷팅 여부
   * @returns {Promise<void>}
   */
  async downloadJSONStream({
    dataIterator,
    schema,
    fileName = 'download',
    res,
    keyToDescription = null,
    pretty = true
  }) {
    const fullFileName = this.getTimestampedFileName(fileName, 'json');

    try {
      // 필드 정의에서 bit 타입 제외
      const filteredSchema = {};
      for (const key in schema) {
        const fieldDef = schema[key];
        const type = typeof fieldDef === 'object' ? fieldDef.type : fieldDef;

        if (type !== 'bit') {
          filteredSchema[key] = fieldDef;
        }
      }

      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename=${encodeURIComponent(fullFileName)}`);

      // JSON 배열 시작
      res.write('[\n');

      let isFirst = true;

      // 데이터 청크 단위로 처리
      for await (const chunk of dataIterator) {
        const transformedChunk = chunk.map(row => {
          const transformedRow = dataTransformer.transformRow(row, filteredSchema, 'json');
          return keyToDescription ? dataTransformer.translateKeys([transformedRow], keyToDescription)[0] : transformedRow;
        });

        for (const row of transformedChunk) {
          // 첫 번째 아이템이 아니면 쉼표 추가
          if (!isFirst) {
            res.write(',\n');
          } else {
            isFirst = false;
          }

          // 아이템 직렬화 및 쓰기
          if (pretty) {
            const jsonStr = JSON.stringify(row, null, 2);
            res.write(jsonStr);
          } else {
            const jsonStr = JSON.stringify(row);
            res.write(jsonStr);
          }
        }
      }

      // JSON 배열 종료
      res.write('\n]');
      res.end();
    } catch (error) {
      logger.error('DownloadService.downloadJSONStream:', error);
      throw ERROR_CODES.UNEXPETED_ERROR;
    }
  }
}

module.exports = DownloadService;