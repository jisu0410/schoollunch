
// 오늘 날짜로 초기화
document.addEventListener('DOMContentLoaded', function() {
    const today = new Date();
    const dateInput = document.getElementById('meal-date');
    dateInput.value = formatDateForInput(today);
});

// 날짜 포맷 함수 (YYYY-MM-DD)
function formatDateForInput(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

// 날짜 포맷 함수 (YYYYMMDD)
function formatDateForAPI(dateString) {
    return dateString.replace(/-/g, '');
}

// 날짜를 한국어 형식으로 포맷
function formatDateKorean(dateString) {
    const date = new Date(dateString);
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
    const weekday = weekdays[date.getDay()];
    
    return `${year}년 ${month}월 ${day}일 (${weekday})`;
}

// 로딩 상태 관리
function showLoading() {
    document.getElementById('loading').classList.remove('hidden');
    document.getElementById('meal-info').classList.add('hidden');
    document.getElementById('error-message').classList.add('hidden');
}

function hideLoading() {
    document.getElementById('loading').classList.add('hidden');
}

// 에러 메시지 표시
function showError(message) {
    hideLoading();
    const errorDiv = document.getElementById('error-message');
    const errorText = document.getElementById('error-text');
    errorText.textContent = message;
    errorDiv.classList.remove('hidden');
    document.getElementById('meal-info').classList.add('hidden');
}

// 급식 정보 표시
function displayMealInfo(mealData, selectedDate) {
    hideLoading();
    const mealInfoDiv = document.getElementById('meal-info');
    const errorDiv = document.getElementById('error-message');
    
    errorDiv.classList.add('hidden');
    mealInfoDiv.classList.remove('hidden');
    
    const formattedDate = formatDateKorean(selectedDate);
    
    if (!mealData || mealData.length === 0) {
        mealInfoDiv.innerHTML = `
            <div class="meal-card">
                <h2>📅 ${formattedDate}</h2>
                <p class="instruction">해당 날짜에 급식 정보가 없습니다.</p>
                <p style="color: #666; font-size: 0.9em; margin-top: 10px;">
                    주말이나 공휴일일 수 있습니다.
                </p>
            </div>
        `;
        return;
    }
    
    let html = `<div class="meal-card">
                    <h2>📅 ${formattedDate}</h2>`;
    
    mealData.forEach(meal => {
        const mealType = getMealTypeName(meal.MMEAL_SC_NM);
        const menuItems = meal.DDISH_NM.split('<br/>');
        
        html += `
            <div class="meal-menu">
                <h3>${mealType}</h3>
                <div class="menu-items">
                    ${menuItems.map(item => 
                        `<span class="menu-item">${item.trim()}</span>`
                    ).join('')}
                </div>
            </div>
        `;
        
        if (meal.CAL_INFO) {
            html += `<p style="color: #666; font-size: 0.9em; margin-top: 10px;">
                        🔥 칼로리: ${meal.CAL_INFO}
                     </p>`;
        }
        
        if (meal.NTR_INFO) {
            html += `<details style="margin-top: 10px;">
                        <summary style="cursor: pointer; color: #667eea; font-weight: bold;">
                            영양정보 보기
                        </summary>
                        <p style="color: #666; font-size: 0.9em; margin-top: 5px; white-space: pre-line;">
                            ${meal.NTR_INFO.replace(/<br\/>/g, '\n')}
                        </p>
                     </details>`;
        }
    });
    
    html += '</div>';
    mealInfoDiv.innerHTML = html;
}

// 급식 유형명 변환
function getMealTypeName(mealType) {
    const mealTypes = {
        '조식': '🌅 아침',
        '중식': '🌞 점심', 
        '석식': '🌙 저녁'
    };
    return mealTypes[mealType] || mealType;
}

// XML 파싱 함수
function parseXMLResponse(xmlText) {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlText, "text/xml");
    
    // 에러 체크
    const result = xmlDoc.getElementsByTagName('RESULT');
    if (result.length > 0) {
        const code = result[0].getElementsByTagName('CODE')[0]?.textContent;
        if (code !== 'INFO-000') {
            const message = result[0].getElementsByTagName('MESSAGE')[0]?.textContent;
            throw new Error(message || '데이터를 불러오는데 실패했습니다.');
        }
    }
    
    // 급식 데이터 추출
    const rows = xmlDoc.getElementsByTagName('row');
    const mealData = [];
    
    for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const mealInfo = {
            MMEAL_SC_NM: row.getElementsByTagName('MMEAL_SC_NM')[0]?.textContent || '',
            DDISH_NM: row.getElementsByTagName('DDISH_NM')[0]?.textContent || '',
            CAL_INFO: row.getElementsByTagName('CAL_INFO')[0]?.textContent || '',
            NTR_INFO: row.getElementsByTagName('NTR_INFO')[0]?.textContent || ''
        };
        mealData.push(mealInfo);
    }
    
    return mealData;
}

// API에서 급식 정보 가져오기
async function fetchMealData(date) {
    const apiUrl = `https://open.neis.go.kr/hub/mealServiceDietInfo?ATPT_OFCDC_SC_CODE=J10&SD_SCHUL_CODE=7530079&MLSV_YMD=${date}`;
    
    try {
        const response = await fetch(apiUrl);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const xmlText = await response.text();
        const mealData = parseXMLResponse(xmlText);
        
        return mealData;
    } catch (error) {
        console.error('Error fetching meal data:', error);
        throw error;
    }
}

// 메인 함수 - 급식 정보 조회
async function getMealInfo() {
    const dateInput = document.getElementById('meal-date');
    const selectedDate = dateInput.value;
    
    if (!selectedDate) {
        showError('날짜를 선택해주세요.');
        return;
    }
    
    const apiDate = formatDateForAPI(selectedDate);
    
    showLoading();
    
    try {
        const mealData = await fetchMealData(apiDate);
        displayMealInfo(mealData, selectedDate);
    } catch (error) {
        let errorMessage = '급식 정보를 불러오는데 실패했습니다.';
        
        if (error.message.includes('INFO-200')) {
            errorMessage = '해당 날짜에 급식 정보가 없습니다.';
        } else if (error.message.includes('CORS')) {
            errorMessage = 'CORS 정책으로 인해 데이터를 불러올 수 없습니다. 프록시 서버가 필요합니다.';
        } else if (error.message) {
            errorMessage = error.message;
        }
        
        showError(errorMessage);
    }
}

// Enter 키로 검색 가능하도록
document.getElementById('meal-date').addEventListener('keypress', function(event) {
    if (event.key === 'Enter') {
        getMealInfo();
    }
});
