import { useEffect, useRef, type KeyboardEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarOutlined, LeftOutlined, ReloadOutlined, RightOutlined } from '@ant-design/icons';
import { useAccessibleHref } from '@app/useAccessibleHref';
import { PageContainer, PageHeader, SectionCard } from '@shared/components';
import { useCurrentRole, useIsMobile } from '@shared/hooks';
import { commandError } from '@shared/lib/commandReceipt';
import { vnToday } from '@shared/lib/format';
import { Alert, Button, Checkbox, Empty, Select, Skeleton, Tabs, Tag } from '@shared/ui';
import { addDays, dayText, isCalendarDay, monthGrid, shiftMonth, weekdayIndex, weekdayNames } from './calendarDates';
import { CALENDAR_LIMIT, calendarCategories, calendarSources, sortCalendarTasks, useCalendarTasks, type CalendarTask } from './calendarTasks';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const OVERDUE_LOOKBACK_DAYS = 30;
const CAPTION = 'text-(length:--font-size-sm) text-text-secondary';

function TaskRow({ task, today, showDay }: { task: CalendarTask; today: string; showDay?: boolean }) {
  const href = useAccessibleHref()(task.path);
  const overdue = task.open && task.day < today;
  const dueSoon = task.open && task.day > today && task.day <= addDays(today, 7);
  return (
    <li className="flex flex-col gap-2 border-b border-border-divider py-3 last:border-b-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          {href ? (
            <Link to={href} className="break-all font-semibold tabular-nums text-text-brand hover:underline">{task.documentNo}</Link>
          ) : <span className="break-all font-semibold tabular-nums">{task.documentNo}</span>}
          <Tag color={task.statusColor} className="m-0 shrink-0">{task.statusLabel}</Tag>
          {(overdue || dueSoon) && (
            <span className={`text-(length:--font-size-sm) font-medium ${overdue ? 'text-status-danger' : 'text-text-brand'}`}>
              {overdue ? 'Quá hẹn' : 'Sắp đến hạn'}{showDay && ` · ${dayText(task.day)}`}
            </span>
          )}
        </div>
        {task.counterparty && <div>{task.counterparty}</div>}
        {task.detail && <div className={CAPTION}>{task.detail}</div>}
      </div>
      {href && <Button variant="outline" className="shrink-0 max-sm:w-full" to={href}>{calendarSources[task.category].action}</Button>}
    </li>
  );
}

export function DeliveryCalendarPage() {
  const [params, setParams] = useSearchParams();
  const role = useCurrentRole();
  const canOpen = useAccessibleHref();
  const compact = useIsMobile();
  const canReadRequests = Boolean(canOpen(calendarSources.requests.path));
  const categories = calendarCategories.filter(category =>
    Boolean(canOpen(calendarSources[category].path)) && !(category === 'issues' && role === 'sales' && canReadRequests),
  );
  const choices = [{ key: 'all', label: 'Tất cả' }, ...categories.map(key => ({ key, label: calendarSources[key].label }))];
  const mode = categories.find(key => key === params.get('mode')) ?? (categories.length === 1 ? categories[0] : 'all');
  const active = categories.filter(key => mode === 'all' || key === mode);
  const today = vnToday();
  const dayParam = params.get('day') ?? '';
  const selected = isCalendarDay(dayParam) ? dayParam : today;
  const month = selected.slice(0, 7);
  const isToday = today === selected;
  const showDone = params.get('done') === '1';
  const change = (patch: Record<string, string>) =>
    setParams({ ...Object.fromEntries(params), ...patch }, { replace: true });
  const grid = useRef<HTMLDivElement>(null);
  const focusDay = useRef('');

  const days = monthGrid(month);
  const datedCells = days.filter(Boolean);
  const lookback = addDays(today, -OVERDUE_LOOKBACK_DAYS);
  const from = isToday && lookback < datedCells[0] ? lookback : datedCells[0];
  const { byDay, sources, truncated } = useCalendarTasks(active, from, datedCells[datedCells.length - 1], showDone);
  const loading = active.some(key => sources[key].isFetching);
  const hasError = active.some(key => sources[key].isError);
  const refresh = () => active.forEach(key => { void sources[key].refetch(); });
  const tasks = sortCalendarTasks(byDay.get(selected) ?? []);
  const overdue = isToday
    ? sortCalendarTasks([...byDay.entries()].filter(([day]) => day < today).flatMap(([, rows]) => rows.filter(row => row.open)))
    : [];
  const openCount = tasks.filter(row => row.open).length;
  const doneCount = tasks.length - openCount;
  const noun = mode === 'requests' ? 'yêu cầu' : mode === 'issues' ? 'phiếu' : 'việc';

  useEffect(() => {
    if (!focusDay.current) return;
    grid.current?.querySelector<HTMLButtonElement>(`button[data-day="${focusDay.current}"]`)?.focus();
    focusDay.current = '';
  }, [selected]);

  const pick = (day: string, focus = false) => {
    if (!isCalendarDay(day) || day === selected) return;
    if (focus) focusDay.current = day;
    change({ day });
  };
  const onDayKeyDown = (event: KeyboardEvent<HTMLElement>, day: string) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
    if (step == null) return;
    event.preventDefault();
    pick(addDays(day, step), true);
  };

  const [year, monthNumber] = month.split('-');
  const dayTitle = `${weekdayNames[weekdayIndex(selected)]}, ${dayText(selected)}${isToday ? ' (hôm nay)' : ''}`;
  const emptyText = hasError ? 'Chưa tải đủ dữ liệu của ngày này.' : 'Ngày này không có việc theo lịch.';
  const summary = tasks.length ? `${openCount} ${noun} cần làm${doneCount ? `, ${doneCount} đã xong` : ''}`
    : loading ? 'Đang tải…' : emptyText;
  return (
    <PageContainer>
      <PageHeader
        title="Công việc trong ngày"
        subtitle="Chọn ngày trên lịch để xem hàng cần giao, phiếu cần xuất, hàng sắp về và hàng trả."
      />
      {categories.length > 1 && (compact ? (
        <Select aria-label="Loại việc" className="w-full" value={mode}
          options={choices.map(({ key, label }) => ({ value: key, label }))}
          onChange={key => change({ mode: key })} />
      ) : (
        <Tabs activeKey={mode} onChange={key => change({ mode: key })} items={choices} />
      ))}

      {active.map(key => sources[key].isError && (
        <Alert key={key} type="error"
          title={`${calendarSources[key].label} · ${commandError(sources[key].error, 'Không tải được dữ liệu.')}`}
          action={<Button variant="outline" onClick={() => void sources[key].refetch()}>Thử lại</Button>} />
      ))}
      {truncated.length > 0 && (
        <Alert type="warning"
          title={`Đã tải ${CALENDAR_LIMIT} chứng từ đầu tiên ở các nhóm ${truncated.map(key => calendarSources[key].label).join(', ')}.`}
          description="Mở danh sách của từng nhóm để xem các chứng từ còn lại." />
      )}

      <div className="grid grid-cols-1 gap-4 md:gap-6 xl:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-4 md:gap-6 xl:col-span-2">
          <SectionCard className="mb-0!">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-divider pb-3">
              <div className="flex min-w-0 items-center gap-2">
                <Button variant="outline" aria-label="Ngày trước" leftIcon={<LeftOutlined />} onClick={() => pick(addDays(selected, -1))} />
                <div className="min-w-0">
                  <h2 className="m-0 text-(length:--font-size-lg) font-semibold text-text-main tabular-nums" aria-live="polite">{dayTitle}</h2>
                  <p className={`${CAPTION} m-0`}>{summary}</p>
                </div>
                <Button variant="outline" aria-label="Ngày sau" leftIcon={<RightOutlined />} onClick={() => pick(addDays(selected, 1))} />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!isToday && <Button variant="outline" onClick={() => pick(today, true)}>Về hôm nay</Button>}
                <Checkbox checked={showDone} onChange={event => change({ done: event.target.checked ? '1' : '0' })}>Hiện cả việc đã xong</Checkbox>
                <Button variant="outline" aria-label="Làm mới" leftIcon={<ReloadOutlined />} loading={loading} onClick={refresh} />
              </div>
            </div>
            {loading && !tasks.length ? (
              <Skeleton active paragraph={{ rows: 4 }} className="pt-3" />
            ) : tasks.length === 0 ? (
              <Empty className="py-6"
                image={<CalendarOutlined className="text-(length:--font-size-2xl) text-text-secondary" aria-hidden="true" />}
                description={emptyText} />
            ) : (
              <ul className="m-0 list-none p-0" aria-label={`Việc ngày ${dayText(selected)}`}>
                {tasks.map(task => <TaskRow key={`${task.category}-${task.id}`} task={task} today={today} />)}
              </ul>
            )}
          </SectionCard>

          {overdue.length > 0 && (
            <SectionCard className="mb-0!" title={<span className="text-status-danger">Quá hạn chưa xong ({overdue.length})</span>}>
              <ul className="m-0 list-none p-0" aria-label="Việc quá hạn chưa xong">
                {overdue.map(task => <TaskRow key={`${task.category}-${task.id}-${task.day}`} task={task} today={today} showDay />)}
              </ul>
            </SectionCard>
          )}
        </div>

        <SectionCard className="mb-0! self-start max-xl:order-first">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <Button variant="outline" aria-label="Tháng trước" leftIcon={<LeftOutlined />} onClick={() => pick(shiftMonth(month, -1))} />
              <h2 className="m-0 text-(length:--font-size-lg) font-semibold text-text-main tabular-nums">Tháng {Number(monthNumber)}/{year}</h2>
              <Button variant="outline" aria-label="Tháng sau" leftIcon={<RightOutlined />} onClick={() => pick(shiftMonth(month, 1))} />
            </div>
            <div ref={grid} role="grid" aria-label={`Lịch tháng ${Number(monthNumber)}/${year}`}>
              <div role="row" className="grid grid-cols-7">
                {WEEKDAYS.map((label, index) => (
                  <div key={label} role="columnheader" aria-label={weekdayNames[index]}
                    className={`py-1 text-center text-(length:--font-size-sm) font-semibold ${index >= 5 ? 'text-text-brand' : 'text-text-secondary'}`}>
                    {label}
                  </div>
                ))}
              </div>
              {Array.from({ length: days.length / 7 }, (_, week) => (
                <div key={week} role="row" className="grid grid-cols-7">
                  {days.slice(week * 7, week * 7 + 7).map((day, column) => {
                    if (!day) return <div key={column} role="gridcell" />;
                    const rows = byDay.get(day) ?? [];
                    const late = day < today && rows.some(task => task.open);
                    const selectedDay = day === selected;
                    const currentDay = day === today;
                    const dayColor = currentDay ? 'bg-brand font-semibold text-text-inverse'
                      : day.startsWith(month) ? 'font-medium text-text-main' : 'text-text-secondary';
                    return (
                      <div key={day} role="gridcell" aria-selected={selectedDay} className="min-w-0 p-0.5">
                        <Button
                          variant="ghost"
                          data-day={day}
                          tabIndex={selectedDay ? 0 : -1}
                          aria-label={`${weekdayNames[weekdayIndex(day)]}, ${dayText(day)}${currentDay ? ', hôm nay' : ''}: ${rows.length ? `${rows.length} ${noun}${late ? ', có việc quá hạn' : ''}` : 'không có việc'}`}
                          onClick={() => pick(day)}
                          onKeyDown={event => onDayKeyDown(event, day)}
                          className={`w-full flex-col gap-0.5! px-0! ${selectedDay ? 'bg-bg-brand-soft! ring-1 ring-border-brand' : ''}`}
                        >
                          <span className={`inline-flex size-6 items-center justify-center rounded-full text-(length:--font-size-sm) tabular-nums ${dayColor}`}>
                            {Number(day.slice(8))}
                          </span>
                          <span aria-hidden="true" className={`size-1.5 rounded-full ${rows.length ? (late ? 'bg-status-warning' : 'bg-brand') : 'bg-transparent'}`} />
                        </Button>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
            <p className={`${CAPTION} m-0`}>Dấu chấm dưới ngày cho biết có việc. Chấm cam báo có việc quá hạn. Dùng phím mũi tên để chọn ngày.</p>
          </div>
        </SectionCard>
      </div>
    </PageContainer>
  );
}
