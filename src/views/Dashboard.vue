<template>
  <div class="dashboard-container">
    <!-- 顶部导航 -->
    <div class="header">
      <div class="header-left">
        <h1><span>📈</span> 全市场 ETF 动量监控看板</h1>
      </div>
      <div class="header-right">
        <div class="meta-info">数据源: 实时数据库 | 状态: {{ dataStatus }}</div>
        <el-button type="danger" size="small" link @click="handleLogout">退出登录</el-button>
      </div>
    </div>

    <div class="main-content" ref="mainContainer">
      <!-- 左侧：列表区 -->
      <div class="left-panel" :style="{ width: leftPanelWidth + 'px' }">
        <div class="filter-bar">
          <div class="filter-row center-row">
            <el-radio-group v-model="stockType" @change="fetchDataWithStats" size="default">
              <el-radio-button label="STOCK">股票/ETF</el-radio-button>
              <el-radio-button label="INDEX">宽基指数</el-radio-button>
            </el-radio-group>
          </div>

          <!-- 统计周期选择 -->
          <div class="filter-row">
            <span class="label">统计周期:</span>
            <el-select v-model="statisticDays" @change="fetchDataWithStats" style="flex: 1" size="small">
              <el-option label="近 7 天" :value="7"></el-option>
              <el-option label="近 15 天" :value="15"></el-option>
              <el-option label="近 30 天" :value="30"></el-option>
            </el-select>
          </div>

          <el-input v-model="searchText" placeholder="搜索代码/名称" class="mb-10" clearable size="small">
            <template #prefix>🔍</template>
          </el-input>
          
          <div class="filter-row">
            <el-select v-model="exchangeFilter" placeholder="交易所" style="width: 100px;" size="small">
              <el-option label="全部" value=""></el-option>
              <el-option label="SH" value="SH"></el-option>
              <el-option label="SZ" value="SZ"></el-option>
            </el-select>
            <el-input-number v-model="minAmount" :min="0" :step="1000" placeholder="最小成交(万)" style="flex: 1;" :controls="false" size="small">
              <template #suffix>万</template>
            </el-input-number>
          </div>
        </div>

        <div class="data-table-container">
          <el-table 
            :data="displayedList" 
            style="width: 100%; height: 100%;" 
            highlight-current-row
            @row-click="handleRowClick"
            :default-sort="{prop: 'score', order: 'descending'}"
            v-loading="loading"
            stripe
            border
            size="small"
          >
            <el-table-column prop="instrumentId" label="代码" width="70" fixed sortable></el-table-column>
            <el-table-column prop="instrumentName" label="名称" min-width="100" show-overflow-tooltip fixed>
              <template #default="scope">
                <span style="font-weight: bold">{{ scope.row.instrumentName }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="score" label="Score" width="80" sortable align="right">
              <template #default="scope">
                <span style="font-weight: bold; color: #303133;">{{ scope.row.score?.toFixed(1) }}</span>
              </template>
            </el-table-column>
            
            <!-- 新增列 -->
            <el-table-column prop="consecutiveUpDays" label="连涨" width="60" sortable align="center">
              <template #default="scope">
                <span v-if="scope.row.consecutiveUpDays > 0" class="text-red">{{ scope.row.consecutiveUpDays }}天</span>
                <span v-else class="text-gray">-</span>
              </template>
            </el-table-column>
            <el-table-column prop="periodIncreaseRate" :label="statisticDays + '日涨幅'" width="90" sortable align="right">
              <template #default="scope">
                <span :class="scope.row.periodIncreaseRate > 0 ? 'text-red' : (scope.row.periodIncreaseRate < 0 ? 'text-green' : '')">
                  {{ scope.row.periodIncreaseRate?.toFixed(2) }}%
                </span>
              </template>
            </el-table-column>
            <el-table-column prop="periodRankingChange" :label="statisticDays + '日变动'" width="80" sortable align="right">
              <template #default="scope">
                <span v-if="scope.row.periodRankingChange > 0" class="rank-up">⬆ {{ scope.row.periodRankingChange }}</span>
                <span v-else-if="scope.row.periodRankingChange < 0" class="rank-down">⬇ {{ Math.abs(scope.row.periodRankingChange) }}</span>
                <span v-else class="text-gray">-</span>
              </template>
            </el-table-column>

            <el-table-column prop="ranking" label="排名" width="70" sortable align="center">
              <template #default="scope">#{{ scope.row.ranking }}</template>
            </el-table-column>
          </el-table>
        </div>
        
        <div class="pagination-container">
          <el-pagination
            v-model:current-page="currentPage"
            v-model:page-size="pageSize"
            :page-sizes="[50, 100, 200]"
            layout="total, sizes, prev, pager, next"
            :total="filteredList.length"
            small
            background
          />
        </div>
      </div>

      <!-- 拖拽条 -->
      <div class="resize-handle" @mousedown="startResize"></div>

      <!-- 右侧：详情与图表 -->
      <div class="right-panel">
        <template v-if="currentEtf">
          <div class="chart-card top-section">
            <div class="card-header">
              <div class="header-info">
                <div class="title-row">
                  <span class="etf-title">{{ currentEtf.instrumentName }}</span>
                  <span class="etf-subtitle">{{ currentEtf.instrumentId }}.{{ currentEtf.exchangeId }}</span>
                </div>
                <div class="stat-tags">
                  <el-tag effect="dark" type="danger">排名: #{{ currentEtf.ranking }}</el-tag>
                  <el-tag type="warning" effect="dark">Score: {{ currentEtf.score?.toFixed(2) }}</el-tag>
                  <el-tag type="info" effect="plain">成交: {{ (currentEtf.amount / 10000).toFixed(0) }}万</el-tag>
                  <el-tag type="success" effect="plain">收盘: {{ currentEtf.close }}</el-tag>
                  <el-tag effect="plain" type="danger" v-if="currentEtf.consecutiveUpDays > 1">已连涨 {{ currentEtf.consecutiveUpDays }} 天</el-tag>
                </div>
              </div>
            </div>

            <!-- 交互控件 -->
            <div class="chart-controls">
              <!-- 指标选择 -->
              <div class="control-group">
                <span class="control-label">主指标:</span>
                <el-radio-group v-model="chartMetric" @change="updateChart" size="small">
                  <el-radio-button label="score">动量得分</el-radio-button>
                  <el-radio-button label="close">收盘走势</el-radio-button>
                  <el-radio-button label="ranking">排名</el-radio-button>
                </el-radio-group>
              </div>
              
              <!-- 历史范围 -->
              <div class="control-group">
                <span class="control-label">范围:</span>
                <el-radio-group v-model="quickTimeRange" @change="handleQuickTimeChange" size="small">
                  <el-radio-button :label="30">30天</el-radio-button>
                  <el-radio-button :label="90">90天</el-radio-button>
                  <el-radio-button :label="180">半年</el-radio-button>
                  <el-radio-button :label="365">1年</el-radio-button>
                </el-radio-group>
              </div>

              <!-- Y轴模式 -->
              <div class="control-group">
                <span class="control-label">Y轴:</span>
                <el-switch
                  v-model="useLogAxis"
                  active-text="对数(直观)"
                  inactive-text="普通"
                  @change="updateChart"
                  inline-prompt
                />
              </div>

              <!-- 对比功能 -->
              <div class="control-group spacer">
                <span class="control-label">📈 对比:</span>
                <el-select
                  v-model="compareList"
                  multiple
                  filterable
                  remote
                  placeholder="输入代码或名称对比"
                  :remote-method="remoteMethod"
                  :loading="searchLoading"
                  @change="handleCompareChange"
                  collapse-tags
                  collapse-tags-tooltip
                  style="width: 250px"
                  size="small"
                  value-key="instrumentId"
                >
                  <el-option
                    v-for="item in instrumentOptions"
                    :key="item.instrumentId"
                    :label="item.instrumentName"
                    :value="item"
                  >
                    <span style="float: left">{{ item.instrumentName }}</span>
                    <span style="float: right; color: #8492a6; font-size: 13px">{{ item.instrumentId }}</span>
                  </el-option>
                </el-select>
              </div>
            </div>

            <div id="trendChart" ref="chartRef" v-loading="chartLoading"></div>
          </div>

          <!-- 底部深度分析区域 -->
          <div class="bottom-section">
            <div class="chart-card analysis-left">
              <h3 class="card-title">🛡️ 量化体检报告</h3>
              <div class="kpi-grid">
                <div class="kpi-item">
                  <div class="kpi-title">近 {{ quickTimeRange }} 天最大回撤</div>
                  <div class="kpi-value text-red">{{ currentMetrics.drawdown }}%</div>
                  <div class="kpi-desc">最高价: {{ currentMetrics.highPrice }}</div>
                </div>
                <div class="kpi-item">
                  <div class="kpi-title">趋势强度</div>
                  <div class="kpi-value" :class="currentMetrics.isUpTrend ? 'text-red' : 'text-green'">
                    {{ currentMetrics.isUpTrend ? '多头' : '空头' }}
                  </div>
                  <div class="kpi-desc">MA20 vs MA60</div>
                </div>
              </div>
              <div class="ma-section">
                <div class="kpi-title">均线状态矩阵</div>
                <div class="ma-matrix">
                  <div class="ma-box" :class="currentMetrics.ma5 ? 'ma-up' : 'ma-down'">MA5</div>
                  <div class="ma-box" :class="currentMetrics.ma10 ? 'ma-up' : 'ma-down'">MA10</div>
                  <div class="ma-box" :class="currentMetrics.ma20 ? 'ma-up' : 'ma-down'">MA20</div>
                  <div class="ma-box" :class="currentMetrics.ma60 ? 'ma-up' : 'ma-down'">MA60</div>
                </div>
              </div>
            </div>

            <div class="chart-card analysis-right">
              <h3 class="card-title">📅 历史数据</h3>
              <el-table :data="historyList" style="width: 100%" height="250" size="small" stripe>
                <el-table-column prop="targetDate" label="日期" width="100">
                  <template #default="scope">{{ formatDateSimple(scope.row.targetDate) }}</template>
                </el-table-column>
                <el-table-column prop="close" label="收盘" width="70"></el-table-column>
                <el-table-column prop="score" label="Score" width="70"></el-table-column>
                <el-table-column prop="rankingChange" label="变动" align="right">
                  <template #default="scope">
                    <span :class="scope.row.rankingChange > 0 ? 'rank-up' : (scope.row.rankingChange < 0 ? 'rank-down' : '')">
                      {{ scope.row.rankingChange }}
                    </span>
                  </template>
                </el-table-column>
              </el-table>
            </div>
          </div>
        </template>
        <div v-else class="empty-state">
          <el-empty description="👈 请在左侧列表中点击任一标的"></el-empty>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, nextTick, watch, onUnmounted } from 'vue'
import * as echarts from 'echarts'
import request from '../utils/request'
import { useRouter } from 'vue-router'

const router = useRouter()

// State
const loading = ref(false)
const chartLoading = ref(false)
const etfList = ref([])
const displayedList = ref([])
const searchText = ref('')
const minAmount = ref(0)
const exchangeFilter = ref('')
const currentPage = ref(1)
const pageSize = ref(50)
const stockType = ref('STOCK')
const statisticDays = ref(7)

const currentEtf = ref(null)
const historyList = ref([])
const dataStatus = ref('初始化中...')
const leftPanelWidth = ref(550)

const chartMetric = ref('score')
const quickTimeRange = ref(90)
const useLogAxis = ref(true)

const compareList = ref([])
const instrumentOptions = ref([])
const allInstrumentsCache = ref([])
const searchLoading = ref(false)
const comparisonDataMap = ref({})

const currentMetrics = ref({ drawdown: 0, highPrice: 0, isUpTrend: false, ma5: false, ma10: false, ma20: false, ma60: false })
let myChart = null
const chartRef = ref(null)

// Methods
const handleLogout = async () => {
  try {
      await request.post('/logout')
      router.push('/login')
  } catch(e) {
      router.push('/login')
  }
}

const formatDateSimple = (dateStr) => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const startResize = (e) => {
  e.preventDefault();
  const startX = e.clientX;
  const startWidth = leftPanelWidth.value;
  const handle = e.target.closest('.resize-handle');
  if (handle) handle.classList.add('active');

  let animationFrameId = null;

  const doDrag = (e) => {
    if (animationFrameId) return;
    animationFrameId = requestAnimationFrame(() => {
      const newWidth = startWidth + (e.clientX - startX);
      if (newWidth >= 300 && newWidth <= 800) {
        leftPanelWidth.value = newWidth;
      }
      animationFrameId = null;
    });
  };

  const stopDrag = () => {
    document.removeEventListener('mousemove', doDrag);
    document.removeEventListener('mouseup', stopDrag);
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
    if (handle) handle.classList.remove('active');
    if (animationFrameId) cancelAnimationFrame(animationFrameId);
    if (myChart) myChart.resize();
  };

  document.addEventListener('mousemove', doDrag);
  document.addEventListener('mouseup', stopDrag);
  document.body.style.cursor = 'col-resize';
  document.body.style.userSelect = 'none';
};

const fetchDataWithStats = async () => {
  loading.value = true;
  try {
    const response = await request.get('/stock-analysis/stats', {
      params: { 
        days: statisticDays.value,
        stockType: stockType.value 
      }
    });
    etfList.value = response.data;
    dataStatus.value = '数据已更新';
  } catch (error) {
    console.error(error);
    dataStatus.value = '更新失败';
  } finally {
    loading.value = false;
  }
};

const loadAllInstruments = async () => {
  try {
    const res = await request.get('/stock-analysis/instruments');
    allInstrumentsCache.value = res.data;
  } catch(e) { console.error(e); }
};

const remoteMethod = (query) => {
  if (query) {
    searchLoading.value = true;
    setTimeout(() => {
      searchLoading.value = false;
      instrumentOptions.value = allInstrumentsCache.value.filter(item => {
        return item.instrumentId.includes(query) || item.instrumentName.includes(query);
      }).slice(0, 20);
    }, 200);
  } else {
    instrumentOptions.value = [];
  }
};

const handleCompareChange = async (selectedItems) => {
  chartLoading.value = true;
  try {
    for (const item of selectedItems) {
      if (!comparisonDataMap.value[item.instrumentId]) {
        const res = await request.get('/stock-analysis/search', {
          params: { exchangeId: item.exchangeId, instrumentId: item.instrumentId }
        });
        comparisonDataMap.value[item.instrumentId] = res.data.sort((a, b) => new Date(a.targetDate) - new Date(b.targetDate));
      }
    }
    updateChart();
  } finally {
    chartLoading.value = false;
  }
};

const fetchHistory = async (exchangeId, instrumentId) => {
  chartLoading.value = true;
  try {
    const response = await request.get('/stock-analysis/search', {
      params: { exchangeId, instrumentId }
    });
    const data = response.data.sort((a, b) => new Date(a.targetDate) - new Date(b.targetDate));
    historyList.value = [...data].reverse();
    updateChartAndMetrics(data);
  } finally {
    chartLoading.value = false;
  }
};

const handleRowClick = (row) => {
  currentEtf.value = row;
  compareList.value = [];
  fetchHistory(row.exchangeId, row.instrumentId);
  nextTick(() => {
    if (!myChart) {
      const el = document.getElementById('trendChart');
      if(el) {
          myChart = echarts.init(el);
          window.addEventListener('resize', () => myChart.resize());
      }
    }
  });
};

const filteredList = computed(() => {
  return etfList.value.filter(item => {
    const matchText = !searchText.value || item.instrumentId.includes(searchText.value) || item.instrumentName.includes(searchText.value);
    const matchAmount = (item.amount || 0) >= minAmount.value * 10000;
    const matchEx = !exchangeFilter.value || item.exchangeId === exchangeFilter.value;
    return matchText && matchAmount && matchEx;
  });
});

watch([filteredList, currentPage, pageSize], () => {
  const start = (currentPage.value - 1) * pageSize.value;
  const end = start + pageSize.value;
  displayedList.value = filteredList.value.slice(start, end);
}, { immediate: true });

watch([searchText, minAmount, exchangeFilter], () => { currentPage.value = 1; });

const handleQuickTimeChange = () => {
  updateChart();
};

const calculateMetrics = (fullHistory) => {
  let endDate = new Date(fullHistory[fullHistory.length - 1].targetDate);
  const startDate = new Date(endDate);
  startDate.setDate(startDate.getDate() - quickTimeRange.value);

  const data = fullHistory.filter(item => {
    const d = new Date(item.targetDate);
    return d >= startDate && d <= endDate;
  });
  
  if (data.length === 0) return;

  const prices = data.map(item => item.close);
  const maxPrice = Math.max(...prices);
  const currentPrice = prices[prices.length - 1];
  const drawdown = ((currentPrice - maxPrice) / maxPrice * 100).toFixed(2);
  
  const calculateMA = (d, count) => {
    if (d.length < count) return 0;
    let sum = 0;
    for(let i=0; i<count; i++) sum += d[d.length-1-i].close;
    return sum/count;
  };
  
  const ma5 = calculateMA(fullHistory, 5);
  const ma10 = calculateMA(fullHistory, 10);
  const ma20 = calculateMA(fullHistory, 20);
  const ma60 = calculateMA(fullHistory, 60);
  const lastClose = fullHistory[fullHistory.length-1].close;

  currentMetrics.value = {
    drawdown: drawdown,
    highPrice: maxPrice.toFixed(3),
    isUpTrend: ma20 > ma60,
    ma5: lastClose > ma5,
    ma10: lastClose > ma10,
    ma20: lastClose > ma20,
    ma60: lastClose > ma60
  };
};

const updateChartAndMetrics = (fullHistory) => {
  calculateMetrics(fullHistory);
  updateChart();
}

const updateChart = () => {
  if (!currentEtf.value || historyList.value.length === 0) return;
  
  const mainHistory = [...historyList.value].reverse();
  
  const endDate = new Date(mainHistory[mainHistory.length - 1].targetDate);
  const startDate = new Date(endDate);
  startDate.setDate(startDate.getDate() - quickTimeRange.value);

  const filterData = (list) => list.filter(item => {
    const d = new Date(item.targetDate);
    return d >= startDate && d <= endDate;
  });

  const mainData = filterData(mainHistory);
  if (mainData.length === 0) return;

  const dates = mainData.map(i => formatDateSimple(i.targetDate));
  
  const series = [];
  const isComparing = compareList.value.length > 0;
  
  const getNormalizedData = (dataList, field) => {
    if (!dataList.length) return [];
    const baseValue = dataList[0][field];
    if (!baseValue) return dataList.map(() => 0);
    return dataList.map(item => ((item[field] - baseValue) / baseValue * 100).toFixed(2));
  };

  let mainSeriesName = currentEtf.value.instrumentName;
  let mainSeriesData = [];
  let yAxisName = '';

  if (isComparing) {
    yAxisName = '累计收益率 (%)';
    mainSeriesName += ' (收益率)';
    mainSeriesData = getNormalizedData(mainData, 'close');
  } else {
    const fieldMap = { 'score': 'score', 'ranking': 'ranking', 'close': 'close' };
    const field = fieldMap[chartMetric.value];
    yAxisName = chartMetric.value === 'score' ? '动量得分' : (chartMetric.value === 'ranking' ? '排名' : '收盘价');
    mainSeriesData = mainData.map(i => i[field]);
  }

  series.push({
    name: mainSeriesName,
    type: 'line',
    data: mainSeriesData,
    showSymbol: false,
    itemStyle: { color: '#303133' },
    lineStyle: { width: 3 },
    z: 10
  });

  if (isComparing) {
    compareList.value.forEach((compItem, idx) => {
      const compHistory = comparisonDataMap.value[compItem.instrumentId];
      if (compHistory) {
        const compDataMap = new Map();
        compHistory.forEach(h => compDataMap.set(formatDateSimple(h.targetDate), h.close));
        
        const compBaseVal = compDataMap.get(dates[0]);
        
        const compSeriesData = dates.map(date => {
          const val = compDataMap.get(date);
          if (val && compBaseVal) {
            return ((val - compBaseVal) / compBaseVal * 100).toFixed(2);
          }
          return null;
        });

        const colors = ['#409eff', '#67c23a', '#e6a23c', '#f56c6c', '#909399'];
        series.push({
          name: compItem.instrumentName,
          type: 'line',
          data: compSeriesData,
          showSymbol: false,
          lineStyle: { width: 2 },
          itemStyle: { color: colors[idx % colors.length] }
        });
      }
    });
  }

  const option = {
    title: { text: isComparing ? '多标的收益率对比' : `${dates[0]} 至 ${dates[dates.length-1]} 走势`, left: 'center', textStyle: { fontSize: 14, color: '#999' } },
    tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } },
    grid: { right: '5%', left: '5%', bottom: '10%', top: '15%', containLabel: true },
    legend: { top: 25 },
    xAxis: { type: 'category', data: dates, axisLine: { lineStyle: { color: '#ccc' } } },
    yAxis: { 
      type: useLogAxis.value && !isComparing ? 'log' : 'value',
      name: yAxisName, 
      scale: true, 
      splitLine: { show: true, lineStyle: { type: 'dashed' } },
      logBase: 10,
      axisLabel: {
        formatter: (val) => isComparing ? val + '%' : val
      }
    },
    series: series
  };
  
  if (myChart) {
    myChart.clear();
    myChart.setOption(option);
  }
};

onMounted(() => {
  fetchDataWithStats();
  loadAllInstruments();
});

onUnmounted(() => {
    if(myChart) myChart.dispose();
})

</script>

<style scoped lang="scss">
.dashboard-container {
  display: flex;
  flex-direction: column;
  height: 100vh;
}

.header {
  background-color: #2c3e50;
  color: white;
  padding: 0 20px;
  height: 60px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
  flex-shrink: 0;
  
  .header-left h1 {
    font-size: 20px;
    margin: 0;
    display: flex;
    align-items: center;
    gap: 10px;
  }
  
  .header-right {
    display: flex;
    align-items: center;
    gap: 20px;
    
    .meta-info {
      font-size: 12px;
      color: #bdc3c7;
    }
  }
}

.main-content {
  flex: 1;
  display: flex;
  overflow: hidden;
}

.left-panel {
  width: 550px;
  background: white;
  display: flex;
  flex-direction: column;
  z-index: 10;
  flex-shrink: 0;
}

.filter-bar {
  padding: 15px;
  border-bottom: 1px solid #ebeef5;
  background: #fff;
  
  .filter-row {
    display: flex;
    gap: 10px;
    margin-bottom: 10px;
    align-items: center;
    
    &.center-row {
      justify-content: center;
    }
    
    .label {
      font-size: 12px;
      color: #666;
      white-space: nowrap;
    }
  }
  
  .mb-10 {
    margin-bottom: 10px;
  }
}

.data-table-container {
  flex: 1;
  overflow: hidden;
}

.pagination-container {
  padding: 5px 10px;
  background: #fff;
  border-top: 1px solid #ebeef5;
  display: flex;
  justify-content: center;
}

.resize-handle {
  width: 8px;
  background: #f5f7fa;
  cursor: col-resize;
  flex-shrink: 0;
  border-left: 1px solid #e6e6e6;
  border-right: 1px solid #e6e6e6;
  transition: background 0.3s;
  position: relative;
  z-index: 100;
  
  &:hover, &.active {
    background: #d9ecff;
    border-color: #c6e2ff;
  }
  
  &::after {
    content: "";
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    height: 20px;
    width: 2px;
    background-color: #c0c4cc;
    border-radius: 1px;
  }
}

.right-panel {
  flex: 1;
  padding: 20px;
  display: flex;
  flex-direction: column;
  background-color: #f0f2f5;
  overflow-y: auto;
  overflow-x: hidden;
}

.chart-card {
  background: white;
  border-radius: 8px;
  padding: 20px;
  box-shadow: 0 2px 12px 0 rgba(0,0,0,0.05);
  margin-bottom: 20px;
  display: flex;
  flex-direction: column;
  
  &.top-section {
    height: 600px;
    flex-shrink: 0;
  }
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 15px;
  border-bottom: 1px solid #ebeef5;
  padding-bottom: 15px;
  
  .etf-title {
    font-size: 24px;
    font-weight: bold;
    color: #303133;
  }
  
  .etf-subtitle {
    color: #909399;
    font-size: 14px;
    margin-left: 10px;
  }
  
  .stat-tags {
    display: flex;
    gap: 15px;
    margin-top: 10px;
  }
}

.chart-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 15px;
  align-items: center;
  margin-bottom: 10px;
  background: #f9fafc;
  padding: 10px 20px;
  border-radius: 4px;
  
  .control-group {
    display: flex;
    align-items: center;
    gap: 10px;
    
    &.spacer {
      flex: 1;
      justify-content: flex-end;
    }
  }
  
  .control-label {
    font-weight: bold;
    color: #606266;
    font-size: 14px;
  }
}

#trendChart {
  flex: 1;
  width: 100%;
  min-height: 0;
}

.bottom-section {
  display: flex;
  gap: 20px;
  height: 350px;
  flex-shrink: 0;
  
  .analysis-left {
    flex: 1;
    display: flex;
    flex-direction: column;
  }
  
  .analysis-right {
    flex: 1;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
}

.card-title {
  margin: 0 0 15px 0;
  font-size: 16px;
  border-left: 4px solid #409eff;
  padding-left: 10px;
}

.kpi-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 15px;
  flex: 1;
  
  .kpi-item {
    background: #f8f9fa;
    border-radius: 6px;
    padding: 15px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    
    .kpi-title {
      font-size: 13px;
      color: #909399;
      margin-bottom: 8px;
    }
    
    .kpi-value {
      font-size: 24px;
      font-weight: bold;
      color: #303133;
    }
    
    .kpi-desc {
      font-size: 12px;
      color: #67c23a;
      margin-top: 5px;
    }
  }
}

.ma-matrix {
  display: flex;
  gap: 10px;
  width: 100%;
  justify-content: space-around;
  margin-top: 10px;
  
  .ma-box {
    flex: 1;
    padding: 8px 0;
    border-radius: 4px;
    text-align: center;
    color: white;
    font-size: 12px;
    font-weight: bold;
    opacity: 0.9;
    
    &.ma-up { background-color: #67c23a; }
    &.ma-down { background-color: #f56c6c; }
  }
}

.text-red { color: #f56c6c; font-weight: bold; }
.text-green { color: #67c23a; font-weight: bold; }
.text-gray { color: #ccc; }
.rank-up { color: #f56c6c; font-weight: bold; }
.rank-down { color: #67c23a; font-weight: bold; }

.empty-state {
  height: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 12px 0 rgba(0,0,0,0.05);
}

::-webkit-scrollbar { width: 8px; height: 8px; }
::-webkit-scrollbar-thumb { background: #dcdfe6; border-radius: 4px; }
::-webkit-scrollbar-track { background: #f5f7fa; }
</style>
