import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { createAdminClient } from '../lib/supabase.js';

export const applicationRouter = Router();
applicationRouter.use(requireAuth);

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const statusLabel = { pending: '검토 중', accepted: '합격', rejected: '탈락' };

function unwrapRows(data) {
  if (data === null || data === undefined) return [];
  if (Array.isArray(data)) return data;
  if (data.data !== undefined) {
    if (Array.isArray(data.data)) return data.data;
    if (data.data !== null) return [data.data];
    return [];
  }
  return [data];
}

function toApplication(row) {
  const board = row.boards ?? row.board ?? null;
  return {
    id: row.id,
    boardId: row.board_id,
    content: row.content,
    status: row.status,
    statusLabel: statusLabel[row.status] ?? row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    board: board ? {
      id: board.id,
      eventName: board.event_name,
      deadline: board.deadline,
      sourceUrl: board.source_url,
      title: board.title,
      recruitingContent: board.recruiting_content,
      recruitmentCount: board.recruitment_count,
      contactEmail: board.contact_email,
      createdAt: board.created_at,
    } : null,
  };
}

// POST /app/record/:boardId - 지원서 작성하여 모집 공고에 지원 (상태: pending)
applicationRouter.post('/record/:boardId', async (req, res, next) => {
  try {
    const { boardId } = req.params;
    const { content } = req.body ?? {};
    const applicantId = req.authUser.id;

    if (!UUID_PATTERN.test(boardId)) {
      return res.status(400).json({ error: '올바른 모집 공고 ID가 아닙니다.' });
    }
    if (typeof content !== 'string' || content.trim().length === 0) {
      return res.status(400).json({ error: '지원서 내용을 입력해 주세요.' });
    }

    const supabase = createAdminClient();
    if (!supabase) {
      return res.status(503).json({ error: '서버의 Supabase service-role 설정이 필요합니다.' });
    }

    const { data: boardData, error: boardError } = await supabase
      .from('boards')
      .select('id')
      .eq('id', boardId)
      .maybeSingle();
    if (boardError) return next(boardError);
    if (!unwrapRows(boardData)[0]) return res.status(404).json({ error: '모집 공고를 찾을 수 없습니다.' });

    let record;
    try {
      const { data, error } = await supabase
        .from('applications')
        .insert({ board_id: boardId, applicant_id: applicantId, content, status: 'pending' })
        .select('id, board_id, applicant_id, content, status, created_at, updated_at');
      if (error?.code === '23505') {
        return res.status(409).json({ error: '이미 지원한 공고입니다.' });
      }
      if (error) return next(error);
      const rows = unwrapRows(data);
      record = rows[0] ?? null;
    } catch (error) {
      if (error?.code === '23505') {
        return res.status(409).json({ error: '이미 지원한 공고입니다.' });
      }
      throw error;
    }

    if (!record) return res.status(500).json({ error: '지원 내역을 생성하지 못했습니다.' });
    return res.status(201).json({ application: toApplication(record) });
  } catch (error) {
    return next(error);
  }
});

// GET /app/record - 마이페이지 > 내가 지원한 공고 목록
applicationRouter.get('/record', async (req, res, next) => {
  try {
    const applicantId = req.authUser.id;
    const supabase = createAdminClient();
    if (!supabase) {
      return res.status(503).json({ error: '서버의 Supabase service-role 설정이 필요합니다.' });
    }
    const { data, error } = await supabase
      .from('applications')
      .select('id, board_id, content, status, created_at, updated_at, boards(id, event_name, deadline, source_url, title, recruiting_content, recruitment_count, contact_email)')
      .eq('applicant_id', applicantId)
      .order('created_at', { ascending: false });
    if (error) return next(error);
    const rows = unwrapRows(data);
    return res.json({ applications: rows.map(toApplication) });
  } catch (error) {
    return next(error);
  }
});

// GET /app/record/state/:boardId - 지원 처리 상태 조회 (pending / accepted / rejected)
applicationRouter.get('/record/state/:boardId', async (req, res, next) => {
  try {
    const { boardId } = req.params;
    const applicantId = req.authUser.id;
    if (!UUID_PATTERN.test(boardId)) {
      return res.status(400).json({ error: '올바른 모집 공고 ID가 아닙니다.' });
    }
    const supabase = createAdminClient();
    if (!supabase) {
      return res.status(503).json({ error: '서버의 Supabase service-role 설정이 필요합니다.' });
    }
    const { data, error } = await supabase
      .from('applications')
      .select('status')
      .eq('applicant_id', applicantId)
      .eq('board_id', boardId)
      .maybeSingle();
    if (error) return next(error);
    const rows = unwrapRows(data);
    if (!rows[0]) return res.status(404).json({ error: '지원 내역을 찾을 수 없습니다.' });
    return res.json({ status: rows[0].status, statusLabel: statusLabel[rows[0].status] });
  } catch (error) {
    return next(error);
  }
});

// DELETE /app/record/:boardId - 지원 취소 (지원 내역 및 지원서 삭제)
applicationRouter.delete('/record/:boardId', async (req, res, next) => {
  try {
    const { boardId } = req.params;
    const applicantId = req.authUser.id;
    if (!UUID_PATTERN.test(boardId)) {
      return res.status(400).json({ error: '올바른 모집 공고 ID가 아닙니다.' });
    }
    const supabase = createAdminClient();
    if (!supabase) {
      return res.status(503).json({ error: '서버의 Supabase service-role 설정이 필요합니다.' });
    }
    const { error } = await supabase
      .from('applications')
      .delete()
      .eq('applicant_id', applicantId)
      .eq('board_id', boardId);
    if (error) return next(error);
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
});
