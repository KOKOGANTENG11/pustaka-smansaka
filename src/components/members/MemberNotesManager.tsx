import React, { useState, useMemo } from 'react';
import { LoanRecord, Member, OperationalNote, User } from '../../types';
import { playSuccessSound } from '../../utils/sound';
import { ModalPortal } from '../ui/ModalPortal';
import {
  Users,
  StickyNote,
  Plus,
  Search,
  Trash2,
  Edit3,
  X,
  Phone,
  BookMarked,
} from 'lucide-react';

interface MemberNotesManagerProps {
  members: Member[];
  loans: LoanRecord[];
  notes: OperationalNote[];
  currentUser: User;
  onAddMember: (member: Member) => void;
  onUpdateMember: (member: Member) => void;
  onDeleteMember: (memberId: string) => void;
  onAddNote: (note: OperationalNote) => void;
  onDeleteNote: (noteId: string) => void;
}

export const MemberNotesManager: React.FC<MemberNotesManagerProps> = ({
  members,
  loans,
  notes,
  currentUser,
  onAddMember,
  onUpdateMember,
  onDeleteMember,
  onAddNote,
  onDeleteNote,
}) => {
  const [subTab, setSubTab] = useState<'members' | 'notes'>('members');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Member modal state
  const [isMemberModalOpen, setIsMemberModalOpen] = useState<boolean>(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [memName, setMemName] = useState<string>('');
  const [memClass, setMemClass] = useState<string>('');
  const [memPhone, setMemPhone] = useState<string>('');
  const [memEmail, setMemEmail] = useState<string>('');
  const [memStatus, setMemStatus] = useState<'aktif' | 'ditangguhkan'>('aktif');
  const [memError, setMemError] = useState<string | null>(null);

  // Note modal state
  const [isNoteModalOpen, setIsNoteModalOpen] = useState<boolean>(false);
  const [noteTitle, setNoteTitle] = useState<string>('');
  const [noteContent, setNoteContent] = useState<string>('');
  const [noteCategory, setNoteCategory] = useState<OperationalNote['category']>('sirkulasi');
  const [noteError, setNoteError] = useState<string | null>(null);

  // Delete confirmation state
  const [deletingMember, setDeletingMember] = useState<Member | null>(null);
  const [deletingNote, setDeletingNote] = useState<OperationalNote | null>(null);

  const activeLoansByMember = useMemo(() => {
    const map = new Map<string, number>();
    loans
      .filter((l) => l.status === 'dipinjam')
      .forEach((l) => {
        if (l.memberId) {
          map.set(l.memberId, (map.get(l.memberId) || 0) + l.totalBooks);
        }
      });
    return map;
  }, [loans]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.memberCode.toLowerCase().includes(q) ||
        m.classOrRole.toLowerCase().includes(q)
    );
  }, [members, searchQuery]);

  const openCreateMember = () => {
    setEditingMember(null);
    setMemName('');
    setMemClass('');
    setMemPhone('');
    setMemEmail('');
    setMemStatus('aktif');
    setMemError(null);
    setIsMemberModalOpen(true);
  };

  const openEditMember = (m: Member) => {
    setEditingMember(m);
    setMemName(m.name);
    setMemClass(m.classOrRole);
    setMemPhone(m.phone || '');
    setMemEmail(m.email || '');
    setMemStatus(m.status);
    setMemError(null);
    setIsMemberModalOpen(true);
  };

  const generateNextMemberCode = (): string => {
    const yearStr = String(new Date().getFullYear());
    const prefix = `ANG-${yearStr}-`;
    let maxSeq = 0;
    members.forEach((m) => {
      if (m.memberCode.startsWith(prefix)) {
        const suffix = parseInt(m.memberCode.slice(prefix.length), 10);
        if (!isNaN(suffix) && suffix > maxSeq) maxSeq = suffix;
      }
    });
    return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
  };

  const handleSaveMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!memName.trim()) {
      setMemError('Nama anggota wajib diisi.');
      return;
    }
    if (!memClass.trim()) {
      setMemError('Kelas atau jabatan wajib diisi.');
      return;
    }
    const cleanEmail = memEmail.trim();
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setMemError('Format alamat email tidak valid.');
      return;
    }

    const payload: Member = {
      id: editingMember ? editingMember.id : `mem-${Date.now()}`,
      memberCode: editingMember ? editingMember.memberCode : generateNextMemberCode(),
      name: memName.trim(),
      classOrRole: memClass.trim(),
      phone: memPhone.trim() || undefined,
      email: cleanEmail || undefined,
      status: memStatus,
      joinedAt: editingMember ? editingMember.joinedAt : new Date().toISOString(),
    };

    if (editingMember) {
      onUpdateMember(payload);
    } else {
      onAddMember(payload);
    }
    playSuccessSound();
    setIsMemberModalOpen(false);
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim()) {
      setNoteError('Judul catatan wajib diisi.');
      return;
    }
    if (!noteContent.trim()) {
      setNoteError('Isi catatan wajib diisi.');
      return;
    }

    const newNote: OperationalNote = {
      id: `note-${Date.now()}`,
      date: new Date().toLocaleString('id-ID', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      authorName: currentUser.name,
      title: noteTitle.trim(),
      content: noteContent.trim(),
      category: noteCategory,
    };

    onAddNote(newNote);
    playSuccessSound();
    setNoteTitle('');
    setNoteContent('');
    setNoteError(null);
    setIsNoteModalOpen(false);
  };

  return (
    <div className="flex-1 h-full overflow-y-auto p-4 sm:p-6 pb-28 md:pb-8 bg-[#F8FAFC] dark:bg-[#0B1120] space-y-5">
      {/* Header & Sub-tab toggle */}
      <div className="max-w-6xl mx-auto w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="text-[20px] sm:text-[22px] font-semibold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
          Anggota &amp; Catatan
        </h2>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <div className="inline-flex gap-1 p-1 bg-white dark:bg-[#111827] rounded-md border border-[#E2E8F0] dark:border-[#1E293B]">
            <button
              type="button"
              onClick={() => setSubTab('members')}
              className={`h-7 px-3 rounded text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors tabular-nums ${
                subTab === 'members'
                  ? 'bg-[#1E3A8A] dark:bg-[#3B82F6] text-white'
                  : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Anggota ({members.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('notes')}
              className={`h-7 px-3 rounded text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors tabular-nums ${
                subTab === 'notes'
                  ? 'bg-[#1E3A8A] dark:bg-[#3B82F6] text-white'
                  : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
              }`}
            >
              <StickyNote className="w-3.5 h-3.5" />
              <span>Catatan ({notes.length})</span>
            </button>
          </div>

          {subTab === 'members' ? (
            <button
              type="button"
              onClick={openCreateMember}
              className="h-9 px-3.5 rounded-md bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Daftar Anggota</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setNoteError(null);
                setIsNoteModalOpen(true);
              }}
              className="h-9 px-3.5 rounded-md bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Catatan</span>
            </button>
          )}
        </div>
      </div>

      {/* MEMBERS SUB-TAB */}
      {subTab === 'members' && (
        <div key="sub-members" className="max-w-6xl mx-auto w-full space-y-4 animate-tab-enter">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B] dark:text-[#94A3B8]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama anggota, kode anggota, atau kelas..."
              aria-label="Cari anggota"
              className="w-full h-9 pl-9 pr-3 bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[13px] text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
            />
          </div>

          <div className="rounded-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] overflow-hidden">
            {filteredMembers.length === 0 ? (
              <div className="py-10 px-4 text-center">
                <div className="flex flex-col items-center gap-2 max-w-sm mx-auto">
                  <p className="text-[13px] text-[#475569] dark:text-[#94A3B8]">
                    {members.length === 0
                      ? 'Belum ada data anggota siswa atau guru.'
                      : 'Tidak ada anggota yang cocok.'}
                  </p>
                  {members.length === 0 ? (
                    <button
                      type="button"
                      onClick={openCreateMember}
                      className="h-8 px-3 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Daftar Anggota</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="h-8 px-3 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer"
                    >
                      Reset Pencarian
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <>
                {/* Mobile Member Cards */}
                <div className="md:hidden divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
                  {filteredMembers.map((m) => {
                    const activeCount = activeLoansByMember.get(m.id) || 0;
                    return (
                      <div key={m.id} className="p-4 flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span className="w-8 h-8 rounded-md bg-[#EFF6FF] dark:bg-[#1E3A8A]/40 border border-[#DBEAFE] dark:border-[#1E3A8A] text-[11px] font-semibold text-[#1E3A8A] dark:text-[#93C5FD] flex items-center justify-center shrink-0">
                            {m.name
                              .split(' ')
                              .slice(0, 2)
                              .map((p) => p[0])
                              .join('')
                              .toUpperCase()}
                          </span>
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[13.5px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                                {m.name}
                              </span>
                              <span
                                className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10.5px] font-semibold capitalize ${
                                  m.status === 'aktif'
                                    ? 'bg-[#ECFDF5] dark:bg-[#059669]/15 text-[#059669] dark:text-[#34D399]'
                                    : 'bg-[#FEF2F2] dark:bg-[#DC2626]/15 text-[#DC2626] dark:text-[#F87171]'
                                }`}
                              >
                                {m.status}
                              </span>
                            </div>
                            <div className="text-[12px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                              <span className="font-mono text-[#1E3A8A] dark:text-[#60A5FA]">
                                {m.memberCode}
                              </span>{' '}
                              · {m.classOrRole}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                              {m.phone && (
                                <span className="inline-flex items-center gap-1 font-mono">
                                  <Phone className="w-3 h-3" />
                                  {m.phone}
                                </span>
                              )}
                              {activeCount > 0 && (
                                <span className="inline-flex items-center gap-1 text-[#B45309] dark:text-[#FBBF24] font-medium">
                                  <BookMarked className="w-3 h-3" />
                                  {activeCount} buku dipinjam
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="inline-flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditMember(m)}
                            className="h-8 w-8 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] text-[#64748B] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] inline-flex items-center justify-center cursor-pointer"
                            aria-label={`Edit ${m.name}`}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingMember(m)}
                            className="h-8 w-8 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] text-[#94A3B8] hover:text-[#DC2626] inline-flex items-center justify-center cursor-pointer"
                            aria-label={`Hapus ${m.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Member Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120]/60">
                        <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap">
                          Kode
                        </th>
                        <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap">
                          Nama
                        </th>
                        <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap">
                          Kelas / Peran
                        </th>
                        <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap">
                          Kontak
                        </th>
                        <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap">
                          Aktif
                        </th>
                        <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap">
                          Status
                        </th>
                        <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] text-right whitespace-nowrap">
                          Aksi
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
                      {filteredMembers.map((m) => {
                        const activeCount = activeLoansByMember.get(m.id) || 0;
                        return (
                          <tr
                            key={m.id}
                            className="hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]/50 transition-colors"
                          >
                            <td className="py-3 px-4 font-mono text-[12.5px] font-medium text-[#1E3A8A] dark:text-[#3B82F6] whitespace-nowrap tabular-nums">
                              {m.memberCode}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="flex items-center gap-2.5">
                                <span className="w-7 h-7 rounded-md bg-[#EFF6FF] dark:bg-[#1E3A8A]/40 border border-[#DBEAFE] dark:border-[#1E3A8A] text-[11px] font-semibold text-[#1E3A8A] dark:text-[#93C5FD] flex items-center justify-center shrink-0">
                                  {m.name
                                    .split(' ')
                                    .slice(0, 2)
                                    .map((p) => p[0])
                                    .join('')
                                    .toUpperCase()}
                                </span>
                                <span className="text-[13.5px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                                  {m.name}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-[13px] text-[#475569] dark:text-[#94A3B8] whitespace-nowrap">
                              {m.classOrRole}
                            </td>
                            <td className="py-3 px-4 text-[12.5px] font-mono text-[#475569] dark:text-[#94A3B8] whitespace-nowrap tabular-nums">
                              {m.phone ? (
                                <span className="inline-flex items-center gap-1">
                                  <Phone className="w-3 h-3 text-[#94A3B8]" />
                                  {m.phone}
                                </span>
                              ) : (
                                <span className="text-[#94A3B8] dark:text-[#64748B]">—</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-[13px] whitespace-nowrap tabular-nums">
                              {activeCount > 0 ? (
                                <span className="inline-flex items-center gap-1 text-[#B45309] dark:text-[#FBBF24] font-medium">
                                  <BookMarked className="w-3.5 h-3.5" />
                                  {activeCount} buku
                                </span>
                              ) : (
                                <span className="text-[#94A3B8] dark:text-[#64748B]">0</span>
                              )}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold capitalize ${
                                  m.status === 'aktif'
                                    ? 'bg-[#ECFDF5] dark:bg-[#059669]/15 border border-[#A7F3D0] dark:border-[#059669]/40 text-[#059669] dark:text-[#34D399]'
                                    : 'bg-[#FEF2F2] dark:bg-[#DC2626]/15 border border-[#FECACA] dark:border-[#DC2626]/40 text-[#DC2626] dark:text-[#F87171]'
                                }`}
                              >
                                {m.status}
                              </span>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEditMember(m)}
                                  className="h-8 w-8 rounded-md text-[#64748B] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] inline-flex items-center justify-center cursor-pointer transition-colors"
                                  aria-label={`Edit ${m.name}`}
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeletingMember(m)}
                                  className="h-8 w-8 rounded-md text-[#94A3B8] hover:text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#DC2626]/15 inline-flex items-center justify-center cursor-pointer transition-colors"
                                  aria-label={`Hapus ${m.name}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* NOTES SUB-TAB */}
      {subTab === 'notes' && (
        <div key="sub-notes" className="max-w-6xl mx-auto w-full animate-tab-enter">
          {notes.length === 0 ? (
            <div className="py-8 px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-y border-[#E2E8F0] dark:border-[#1E293B]">
              <div className="space-y-0.5">
                <p className="text-[13.5px] font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                  Catatan shift pustakawan masih kosong
                </p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Catat jadwal perbaikan rak, pengadaan buku baru, atau serah terima tugas harian.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsNoteModalOpen(true)}
                className="h-8 px-3 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] inline-flex items-center gap-1.5 cursor-pointer shrink-0 self-start sm:self-auto"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Catatan</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {notes.map((note) => (
                <div
                  key={note.id}
                  className="p-4 rounded-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[11px] tabular-nums">
                        <span className="font-semibold uppercase tracking-wider text-[#1E3A8A] dark:text-[#60A5FA]">
                          {note.category}
                        </span>
                        <span className="text-[#94A3B8]">·</span>
                        <span className="text-[#64748B] dark:text-[#94A3B8]">
                          {note.date}
                        </span>
                      </div>
                      <h3 className="text-[14px] font-semibold text-[#0F172A] dark:text-[#F8FAFC] mt-1 leading-snug">
                        {note.title}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeletingNote(note)}
                      className="h-7 w-7 rounded-md text-[#94A3B8] hover:text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#DC2626]/15 flex items-center justify-center cursor-pointer shrink-0"
                      aria-label={`Hapus catatan ${note.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-[13px] text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
                    {note.content}
                  </p>
                  <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] pt-0.5">
                    Oleh {note.authorName}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Member Modal */}
      {isMemberModalOpen && (
        <ModalPortal>
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-[#0F172A]/60 backdrop-blur-xs">
            <form
              onSubmit={handleSaveMember}
              className="w-full max-w-md bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-lg overflow-hidden shadow-xl max-h-[88dvh] flex flex-col"
            >
              <div className="px-5 py-4 border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between">
                <h3 className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  {editingMember ? 'Ubah Data Anggota' : 'Daftarkan Anggota Baru'}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsMemberModalOpen(false)}
                  className="p-1 rounded-md text-[#64748B] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] cursor-pointer"
                  aria-label="Tutup"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-3.5 text-xs overflow-y-auto">
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
                    Nama Lengkap *
                  </label>
                  <input
                    type="text"
                    value={memName}
                    onChange={(e) => {
                      setMemName(e.target.value);
                      if (memError) setMemError(null);
                    }}
                    placeholder="Contoh: Aisyah Maharani"
                    className="w-full h-10 px-3 bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[13px] text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
                    Kelas / Jabatan *
                  </label>
                  <input
                    type="text"
                    value={memClass}
                    onChange={(e) => {
                      setMemClass(e.target.value);
                      if (memError) setMemError(null);
                    }}
                    placeholder="Contoh: X IPA 2 / Guru"
                    className="w-full h-10 px-3 bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[13px] text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
                      No. WhatsApp
                    </label>
                    <input
                      type="text"
                      value={memPhone}
                      onChange={(e) => setMemPhone(e.target.value)}
                      placeholder="08xx-xxxx-xxxx"
                      className="w-full h-10 px-3 bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[13px] font-mono tabular-nums text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
                      Status Keanggotaan
                    </label>
                    <select
                      value={memStatus}
                      onChange={(e) => setMemStatus(e.target.value as 'aktif' | 'ditangguhkan')}
                      className="w-full h-10 px-3 bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[13px] text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                    >
                      <option value="aktif">Aktif</option>
                      <option value="ditangguhkan">Ditangguhkan</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
                    Email (Opsional)
                  </label>
                  <input
                    type="email"
                    value={memEmail}
                    onChange={(e) => {
                      setMemEmail(e.target.value);
                      if (memError) setMemError(null);
                    }}
                    placeholder="nama@smansaka.sch.id"
                    className="w-full h-10 px-3 bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[13px] text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                  />
                </div>

                {memError && (
                  <div className="p-2.5 rounded-md bg-[#FEF2F2] dark:bg-[#DC2626]/15 border border-[#FECACA] dark:border-[#DC2626]/40 text-[#DC2626] dark:text-[#F87171] font-medium">
                    {memError}
                  </div>
                )}

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsMemberModalOpen(false)}
                    className="flex-1 h-9 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] font-medium text-[#334155] dark:text-[#CBD5E1] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="flex-[2] h-9 rounded-md bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white font-semibold cursor-pointer"
                  >
                    Simpan Anggota
                  </button>
                </div>
              </div>
            </form>
          </div>
        </ModalPortal>
      )}

      {/* Note Modal */}
      {isNoteModalOpen && (
        <ModalPortal>
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-[#0F172A]/60 backdrop-blur-xs">
            <form
              onSubmit={handleSaveNote}
              className="w-full max-w-md bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-lg overflow-hidden shadow-xl max-h-[88dvh] flex flex-col"
            >
              <div className="px-5 py-4 border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between shrink-0">
                <h3 className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  Tambah Catatan Perpustakaan
                </h3>
                <button
                  type="button"
                  onClick={() => setIsNoteModalOpen(false)}
                  className="p-1 rounded-md text-[#64748B] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] cursor-pointer"
                  aria-label="Tutup"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-3.5 text-xs overflow-y-auto">
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
                    Kategori
                  </label>
                  <select
                    value={noteCategory}
                    onChange={(e) => setNoteCategory(e.target.value as OperationalNote['category'])}
                    className="w-full h-10 px-3 bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[13px] text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                  >
                    <option value="sirkulasi">Sirkulasi</option>
                    <option value="koleksi">Koleksi</option>
                    <option value="perbaikan">Perbaikan</option>
                    <option value="lainnya">Lainnya</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
                    Judul Catatan *
                  </label>
                  <input
                    type="text"
                    value={noteTitle}
                    onChange={(e) => {
                      setNoteTitle(e.target.value);
                      if (noteError) setNoteError(null);
                    }}
                    placeholder="Misal: Pengadaan Buku Kurikulum Baru"
                    className="w-full h-10 px-3 bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[13px] text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
                    Isi Catatan *
                  </label>
                  <textarea
                    rows={3}
                    value={noteContent}
                    onChange={(e) => {
                      setNoteContent(e.target.value);
                      if (noteError) setNoteError(null);
                    }}
                    placeholder="Tulis rincian informasi di sini..."
                    className="w-full p-3 bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[13px] text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                  />
                </div>
                {noteError && (
                  <div className="p-2.5 rounded-md bg-[#FEF2F2] dark:bg-[#DC2626]/15 border border-[#FECACA] dark:border-[#DC2626]/40 text-[#DC2626] dark:text-[#F87171] font-medium">
                    {noteError}
                  </div>
                )}
                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsNoteModalOpen(false)}
                    className="flex-1 h-9 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] font-medium text-[#334155] dark:text-[#CBD5E1] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="flex-[2] h-9 rounded-md bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white font-semibold cursor-pointer"
                  >
                    Simpan Catatan
                  </button>
                </div>
              </div>
            </form>
          </div>
        </ModalPortal>
      )}

      {/* Delete Member Confirmation Modal */}
      {deletingMember && (
        <ModalPortal>
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#0F172A]/60 backdrop-blur-xs">
            <div className="w-full max-w-sm bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-lg shadow-xl p-5 space-y-4">
              <h3 className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                Hapus Data Anggota?
              </h3>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Anggota <strong className="text-[#0F172A] dark:text-[#F8FAFC]">{deletingMember.name}</strong> ({deletingMember.memberCode}) akan dihapus dari daftar keanggotaan.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setDeletingMember(null)}
                  className="flex-1 h-9 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-xs font-medium text-[#334155] dark:text-[#CBD5E1] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteMember(deletingMember.id);
                    setDeletingMember(null);
                  }}
                  className="flex-1 h-9 rounded-md bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
                >
                  Ya, Hapus
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Delete Note Confirmation Modal */}
      {deletingNote && (
        <ModalPortal>
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#0F172A]/60 backdrop-blur-xs">
            <div className="w-full max-w-sm bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-lg shadow-xl p-5 space-y-4">
              <h3 className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                Hapus Catatan Operasional?
              </h3>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Catatan <strong className="text-[#0F172A] dark:text-[#F8FAFC]">{deletingNote.title}</strong> akan dihapus permanen.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setDeletingNote(null)}
                  className="flex-1 h-9 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-xs font-medium text-[#334155] dark:text-[#CBD5E1] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteNote(deletingNote.id);
                    setDeletingNote(null);
                  }}
                  className="flex-1 h-9 rounded-md bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
                >
                  Ya, Hapus
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};
