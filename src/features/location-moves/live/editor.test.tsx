import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { LiveLocationMoveEditorPage } from './pages';
const mocks = vi.hoisted(() => ({ data: { id: 'one', documentNo: 'LCV-01', warehouseName: 'Kho 1', workflowStatus: 'OPEN', createdBy: 'me', version: 2 }, user: 'me' }));
vi.mock('@shared/hooks', () => ({ useHasPermission: () => true, getCurrentUser: () => ({ id: mocks.user }) }));
vi.mock('./api', () => ({ useGetLiveLocationMoveQuery: () => ({ currentData: mocks.data, isFetching: false }) }));
vi.mock('./MoveForm', () => ({ MoveForm: ({ onDone }: { onDone: (id: string) => void }) => <button onClick={() => onDone('one')}>Lưu cập nhật</button> }));
afterEach(() => { cleanup(); mocks.data.workflowStatus = 'OPEN'; mocks.user = 'me'; });
function setup() { render(<MemoryRouter initialEntries={['/location-moves/one/edit']}><Routes><Route path="/location-moves/:id/edit" element={<LiveLocationMoveEditorPage />} /><Route path="/location-moves/:id" element={<p>Trang chi tiết đơn</p>} /></Routes></MemoryRouter>); }
it('opens a dedicated editor and returns to details after saving', () => { setup(); expect(screen.getByRole('heading', { name: 'Cập nhật đơn chuyển vị trí' })).toBeInTheDocument(); fireEvent.click(screen.getByRole('button', { name: 'Lưu cập nhật' })); expect(screen.getByText('Trang chi tiết đơn')).toBeInTheDocument(); });
it('blocks editing a confirmed document or a document by another creator', () => { mocks.data.workflowStatus = 'CONFIRMED'; setup(); expect(screen.getByRole('alert')).toHaveTextContent('không còn được phép'); expect(screen.queryByRole('button', { name: 'Lưu cập nhật' })).not.toBeInTheDocument(); cleanup(); mocks.data.workflowStatus = 'OPEN'; mocks.user = 'someone-else'; setup(); expect(screen.getByRole('alert')).toHaveTextContent('không còn được phép'); });
