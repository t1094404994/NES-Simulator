import AddIcon from '@mui/icons-material/Add';
import SearchIcon from '@mui/icons-material/Search';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  InputAdornment,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { slugifyEnglishName, type GameItem } from '@nes/shared';
import { createGame, formatDateTime, listGames, removeGame, replaceRom, updateCover, updateNames } from '../api';
import { LoadingBlock } from '../components/LoadingBlock';

export function GamesPage() {
  const [games, setGames] = useState<GameItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [coverGame, setCoverGame] = useState<GameItem | null>(null);
  const [romGame, setRomGame] = useState<GameItem | null>(null);
  const [nameGame, setNameGame] = useState<GameItem | null>(null);
  const [deleteGame, setDeleteGame] = useState<GameItem | null>(null);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) {
      return games;
    }
    return games.filter((game) => {
      const haystack = `${game.titleZh} ${game.titleEn} ${game.slug ?? ''} ${game.title}`.toLowerCase();
      return haystack.includes(keyword);
    });
  }, [games, query]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const safePage = Math.min(page, pageCount - 1);
  const pageRows = filtered.slice(safePage * rowsPerPage, safePage * rowsPerPage + rowsPerPage);

  useEffect(() => {
    document.title = '游戏管理 · NES 管理后台';
  }, []);

  async function load() {
    try {
      setGames(await listGames());
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '游戏列表加载失败');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    if (page !== safePage) {
      setPage(safePage);
    }
  }, [page, safePage]);

  return (
    <Stack spacing={3}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, gap: 2 }}
      >
        <Box>
          <Typography variant="h5">游戏管理</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            新增、改名、更换封面，或删除游戏。英文名会变成公开地址。
          </Typography>
        </Box>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ width: { xs: '100%', sm: 'auto' } }}>
          <TextField
            size="small"
            placeholder="搜索游戏名称"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(0);
            }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" />
                  </InputAdornment>
                ),
              },
            }}
            sx={{ width: { xs: '100%', sm: 260 } }}
          />
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setCreateOpen(true)}>
            新增游戏
          </Button>
        </Stack>
      </Stack>
      {loading ? <LoadingBlock label="正在加载游戏" /> : null}
      {!loading && error ? (
        <Alert severity="error" action={<Button color="inherit" onClick={() => void load()}>重试</Button>}>
          {error}
        </Alert>
      ) : null}
      {!loading && !error ? (
        <TableContainer sx={{ bgcolor: 'background.paper', borderRadius: 2, border: 1, borderColor: 'divider' }}>
          <Table sx={{ whiteSpace: 'nowrap' }}>
            <TableHead>
              <TableRow>
                <TableCell>封面</TableCell>
                <TableCell>中文名</TableCell>
                <TableCell>英文名</TableCell>
                <TableCell>地址</TableCell>
                <TableCell>创建时间</TableCell>
                <TableCell align="right">操作</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6}>
                    <Typography color="text.secondary">
                      {games.length === 0 ? '还没有游戏。' : '没有匹配的游戏。'}
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : pageRows.map((game) => (
                <TableRow key={game.id} hover>
                  <TableCell>
                    <Box
                      component="img"
                      src={game.coverUrl}
                      alt=""
                      sx={{ width: 72, height: 54, objectFit: 'cover', borderRadius: 1, bgcolor: 'action.hover', display: 'block' }}
                    />
                  </TableCell>
                  <TableCell>{game.titleZh || game.title}</TableCell>
                  <TableCell>
                    {game.titleEn ? game.titleEn : <Typography variant="body2" color="warning.main">缺少英文名</Typography>}
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
                      {`/play/${game.slug || game.id}`}
                    </Typography>
                  </TableCell>
                  <TableCell>{formatDateTime(game.createdAt)}</TableCell>
                  <TableCell align="right">
                    <Button size="small" onClick={() => setNameGame(game)}>编辑资料</Button>
                    <Button size="small" onClick={() => setCoverGame(game)}>更换封面</Button>
                    <Button size="small" onClick={() => setRomGame(game)}>更换 ROM</Button>
                    <Button size="small" color="error" onClick={() => setDeleteGame(game)}>删除</Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TablePagination
            component="div"
            count={filtered.length}
            page={filtered.length === 0 ? 0 : safePage}
            onPageChange={(_event, next) => setPage(next)}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={(event) => {
              setRowsPerPage(Number(event.target.value));
              setPage(0);
            }}
            rowsPerPageOptions={[10, 20, 50]}
            labelRowsPerPage="每页"
            labelDisplayedRows={({ from, to, count }) => `${from}–${to}，共 ${count} 条`}
          />
        </TableContainer>
      ) : null}
      {createOpen ? (
        <CreateDialog
          onClose={() => setCreateOpen(false)}
          onCreated={() => {
            setCreateOpen(false);
            setNotice('已新增游戏');
            void load();
          }}
        />
      ) : null}
      {nameGame ? (
        <NameDialog
          game={nameGame}
          onClose={() => setNameGame(null)}
          onSaved={() => {
            setNameGame(null);
            setNotice('已更新名称');
            void load();
          }}
        />
      ) : null}
      {coverGame ? (
        <CoverDialog
          game={coverGame}
          onClose={() => setCoverGame(null)}
          onSaved={() => {
            setCoverGame(null);
            setNotice('已更换封面');
            void load();
          }}
        />
      ) : null}
      {romGame ? (
        <RomDialog
          game={romGame}
          onClose={() => setRomGame(null)}
          onSaved={() => {
            setRomGame(null);
            setNotice('已更换 ROM');
            void load();
          }}
        />
      ) : null}
      {deleteGame ? (
        <DeleteDialog
          game={deleteGame}
          onClose={() => setDeleteGame(null)}
          onDeleted={() => {
            setDeleteGame(null);
            setNotice('已删除游戏');
            void load();
          }}
        />
      ) : null}
      <Snackbar
        open={Boolean(notice)}
        autoHideDuration={3000}
        onClose={() => setNotice('')}
        message={notice}
      />
    </Stack>
  );
}

function FileField({
  label,
  accept,
  file,
  onChange,
}: {
  label: string;
  accept: string;
  file: File | null;
  onChange: (file: File | null) => void;
}) {
  return (
    <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
      <Button variant="outlined" component="label">
        {label}
        <input
          hidden
          type="file"
          accept={accept}
          onChange={(event) => onChange(event.target.files?.[0] ?? null)}
        />
      </Button>
      <Typography variant="body2" color="text.secondary" noWrap sx={{ minWidth: 0 }}>
        {file ? file.name : '未选择'}
      </Typography>
    </Stack>
  );
}

function nameError(titleZh: string, titleEn: string): string {
  const zh = titleZh.trim();
  const en = titleEn.trim();
  if (!zh || zh.length > 80) {
    return '中文名必填，且不超过 80 个字';
  }
  if (!en || en.length > 80) {
    return '英文名必填，且不超过 80 个字';
  }
  if (!slugifyEnglishName(en)) {
    return '英文名需要包含字母或数字';
  }
  return '';
}

function CreateDialog({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [titleZh, setTitleZh] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [rom, setRom] = useState<File | null>(null);
  const [cover, setCover] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const invalid = nameError(titleZh, titleEn);
    if (invalid) {
      setError(invalid);
      return;
    }
    if (!rom || !cover) {
      setError('请同时选择 ROM 和封面');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await createGame({ titleZh: titleZh.trim(), titleEn: titleEn.trim(), rom, cover });
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败');
      setSaving(false);
    }
  }

  return (
    <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="sm">
      <Box component="form" onSubmit={(event) => void submit(event)}>
        <DialogTitle>新增游戏</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {error ? <Alert severity="error">{error}</Alert> : null}
            <TextField
              label="中文名"
              value={titleZh}
              onChange={(event) => setTitleZh(event.target.value)}
              required
              autoFocus
              fullWidth
            />
            <TextField
              label="英文名"
              value={titleEn}
              onChange={(event) => setTitleEn(event.target.value)}
              required
              fullWidth
              helperText="公开地址使用英文名，例如 Super Mario Bros 3"
            />
            <FileField label="选择 ROM" accept=".nes,application/octet-stream" file={rom} onChange={setRom} />
            <FileField label="选择封面" accept="image/jpeg,image/png,image/webp,image/gif" file={cover} onChange={setCover} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={saving}>取消</Button>
          <Button type="submit" variant="contained" disabled={saving}>{saving ? '保存中' : '保存'}</Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

function NameDialog({
  game,
  onClose,
  onSaved,
}: {
  game: GameItem;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [titleZh, setTitleZh] = useState(game.titleZh);
  const [titleEn, setTitleEn] = useState(game.titleEn);
  const [description, setDescription] = useState(game.description);
  const [category, setCategory] = useState(game.category);
  const [published, setPublished] = useState(game.published);
  const [featured, setFeatured] = useState(game.featured);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const invalid = nameError(titleZh, titleEn);
    if (invalid) {
      setError(invalid);
      return;
    }
    setSaving(true);
    setError('');
    try {
      await updateNames(game.id, {
        titleZh: titleZh.trim(),
        titleEn: titleEn.trim(),
        description: description.trim(),
        category: category.trim(),
        published,
        featured,
      });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败');
      setSaving(false);
    }
  }

  return (
    <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="sm">
      <Box component="form" onSubmit={(event) => void submit(event)}>
        <DialogTitle>编辑资料</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {error ? <Alert severity="error">{error}</Alert> : null}
            <TextField
              label="中文名"
              value={titleZh}
              onChange={(event) => setTitleZh(event.target.value)}
              required
              autoFocus
              fullWidth
            />
            <TextField
              label="英文名"
              value={titleEn}
              onChange={(event) => setTitleEn(event.target.value)}
              required
              fullWidth
              helperText="修改英文名会改变 /play/ 后面的地址。旧的英文地址不再保留。"
            />
            <TextField label="简介" value={description} onChange={(event) => setDescription(event.target.value)} fullWidth multiline minRows={3} />
            <TextField label="分类" value={category} onChange={(event) => setCategory(event.target.value)} fullWidth />
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <Switch checked={published} onChange={(event) => setPublished(event.target.checked)} />
              <Typography>公开</Typography>
              <Switch checked={featured} onChange={(event) => setFeatured(event.target.checked)} />
              <Typography>推荐</Typography>
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={saving}>取消</Button>
          <Button type="submit" variant="contained" disabled={saving}>{saving ? '保存中' : '保存'}</Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

function RomDialog({
  game,
  onClose,
  onSaved,
}: {
  game: GameItem;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [rom, setRom] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!rom) {
      setError('请选择 ROM');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await replaceRom(game.id, rom);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败');
      setSaving(false);
    }
  }

  return (
    <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="sm">
      <Box component="form" onSubmit={(event) => void submit(event)}>
        <DialogTitle>更换 ROM</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {error ? <Alert severity="error">{error}</Alert> : null}
            <FileField label="选择 ROM" accept=".nes,application/octet-stream" file={rom} onChange={setRom} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={saving}>取消</Button>
          <Button type="submit" variant="contained" disabled={saving}>{saving ? '保存中' : '保存'}</Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

function CoverDialog({
  game,
  onClose,
  onSaved,
}: {
  game: GameItem;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [cover, setCover] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!cover) {
      setPreview('');
      return;
    }
    const url = URL.createObjectURL(cover);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [cover]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!cover) {
      setError('请选择封面图片');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await updateCover(game.id, cover);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败');
      setSaving(false);
    }
  }

  return (
    <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="sm">
      <Box component="form" onSubmit={(event) => void submit(event)}>
        <DialogTitle>更换封面</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography variant="body2" color="text.secondary">{game.title}</Typography>
            {error ? <Alert severity="error">{error}</Alert> : null}
            <Box
              component="img"
              src={preview || game.coverUrl}
              alt=""
              sx={{ width: 160, height: 120, objectFit: 'cover', borderRadius: 1, bgcolor: 'action.hover' }}
            />
            <FileField label="选择封面" accept="image/jpeg,image/png,image/webp,image/gif" file={cover} onChange={setCover} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={saving}>取消</Button>
          <Button type="submit" variant="contained" disabled={saving}>保存</Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

function DeleteDialog({
  game,
  onClose,
  onDeleted,
}: {
  game: GameItem;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function confirm() {
    setSaving(true);
    setError('');
    try {
      await removeGame(game.id);
      onDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败');
      setSaving(false);
    }
  }

  return (
    <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="xs">
      <DialogTitle>删除游戏</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          {error ? <Alert severity="error">{error}</Alert> : null}
          <Typography>确定删除「{game.title}」？删除后不能恢复。</Typography>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>取消</Button>
        <Button color="error" variant="contained" onClick={() => void confirm()} disabled={saving}>
          {saving ? '删除中' : '删除'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
