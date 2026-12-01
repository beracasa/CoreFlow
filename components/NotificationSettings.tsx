import React, { useState, useEffect, useMemo } from 'react';
import { UserSupabaseService } from '../src/services/UserSupabaseService';
import { useAuth } from '../contexts/AuthContext';
import { UserProfile, ExternalNotificationRecipient, NotificationPreferences } from '../types';
import {
  Bell,
  AlertTriangle,
  Package,
  CheckSquare,
  Save,
  Loader2,
  Search,
  User as UserIcon,
  Mail,
  UserPlus,
  Trash2,
  X,
  Check,
  Wrench
} from 'lucide-react';

type AlertType = 'alerts_rmant02' | 'alerts_rmant05' | 'low_stock' | 'pending_approvals';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface RecipientListItem {
  id: string;
  full_name: string;
  email: string;
  roleName?: string;
  isExternal: boolean;
}

interface AlertSectionProps {
  alertType: AlertType;
  title: string;
  description: string;
  icon: React.ReactNode;
  iconBg: string;
  iconColor: string;
  users: UserProfile[];
  externalRecipients: ExternalNotificationRecipient[];
  selectedUserIds: Set<string>;
  selectedExternalIds: Set<string>;
  searchTerm: string;
  onSearchChange: (val: string) => void;
  onToggleUser: (userId: string) => void;
  onToggleExternal: (recipientId: string) => void;
  onAddExternal: (alertType: AlertType, fullName: string, email: string) => Promise<{ ok: boolean; message?: string }>;
  onDeleteExternal: (recipient: ExternalNotificationRecipient) => Promise<void>;
}

const AlertSection = ({
  alertType,
  title,
  description,
  icon,
  iconBg,
  iconColor,
  users,
  externalRecipients,
  selectedUserIds,
  selectedExternalIds,
  searchTerm,
  onSearchChange,
  onToggleUser,
  onToggleExternal,
  onAddExternal,
  onDeleteExternal
}: AlertSectionProps) => {
  const [isAddingExternal, setIsAddingExternal] = useState(false);
  const [extName, setExtName] = useState('');
  const [extEmail, setExtEmail] = useState('');
  const [extError, setExtError] = useState<string | null>(null);
  const [extFeedback, setExtFeedback] = useState<string | null>(null);
  const [isSubmittingExt, setIsSubmittingExt] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const combinedRecipients = useMemo<RecipientListItem[]>(() => {
    const appUsers: RecipientListItem[] = users.map(u => ({
      id: u.id,
      full_name: u.full_name,
      email: u.email,
      roleName: u.roleName,
      isExternal: false
    }));
    const externals: RecipientListItem[] = externalRecipients.map(r => ({
      id: r.id,
      full_name: r.full_name,
      email: r.email,
      isExternal: true
    }));
    return [...externals, ...appUsers].sort((a, b) =>
      a.full_name.localeCompare(b.full_name, 'es', { sensitivity: 'base' })
    );
  }, [users, externalRecipients]);

  const filteredRecipients = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return combinedRecipients;
    return combinedRecipients.filter(r =>
      r.full_name.toLowerCase().includes(term) ||
      r.email.toLowerCase().includes(term) ||
      (r.roleName && r.roleName.toLowerCase().includes(term)) ||
      (r.isExternal && 'externo'.includes(term))
    );
  }, [combinedRecipients, searchTerm]);

  const totalSelectedCount = selectedUserIds.size + selectedExternalIds.size;

  const handleSubmitExternal = async (e: React.FormEvent) => {
    e.preventDefault();
    setExtError(null);
    setExtFeedback(null);

    const trimmedName = extName.trim();
    const trimmedEmail = extEmail.trim().toLowerCase();

    if (!trimmedName) {
      setExtError('Ingresa el nombre de la persona.');
      return;
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setExtError('Ingresa un correo electrónico válido.');
      return;
    }

    setIsSubmittingExt(true);
    try {
      const result = await onAddExternal(alertType, trimmedName, trimmedEmail);
      if (result.ok) {
        setExtName('');
        setExtEmail('');
        if (result.message) {
          setExtFeedback(result.message);
          setTimeout(() => setExtFeedback(null), 4000);
        }
        setIsAddingExternal(false);
      } else if (result.message) {
        setExtError(result.message);
      }
    } finally {
      setIsSubmittingExt(false);
    }
  };

  const handleRemoveExternal = async (e: React.MouseEvent, recipientId: string) => {
    e.stopPropagation();
    const recipient = externalRecipients.find(r => r.id === recipientId);
    if (!recipient) return;

    const confirmed = window.confirm(
      `¿Eliminar a "${recipient.full_name}" (${recipient.email}) de los destinatarios externos?\nDejará de recibir todas las notificaciones.`
    );
    if (!confirmed) return;

    setDeletingId(recipientId);
    try {
      await onDeleteExternal(recipient);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="bg-industrial-900/60 border border-industrial-700/60 rounded-2xl overflow-hidden shadow-xl transition-all duration-200 hover:border-industrial-600 flex flex-col">
      {/* Header */}
      <div className="p-5 border-b border-industrial-700/50 flex items-start gap-4">
        <div className={`p-3.5 ${iconBg} ${iconColor} rounded-xl shadow-inner shrink-0`}>
          {icon}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-3">
            <h4 className="text-white font-bold text-lg tracking-tight truncate">{title}</h4>
            <span className={`text-xs px-2.5 py-1 rounded-full font-semibold shrink-0 transition-colors ${
              totalSelectedCount > 0
                ? 'bg-industrial-accent/20 text-industrial-accent border border-industrial-accent/30'
                : 'bg-industrial-800 text-industrial-400 border border-industrial-700'
            }`}>
              {totalSelectedCount} {totalSelectedCount === 1 ? 'destinatario' : 'destinatarios'}
            </span>
          </div>
          <p className="text-sm text-industrial-400 mt-1.5 leading-relaxed">{description}</p>
        </div>
      </div>

      {/* Search, Add External & List */}
      <div className="p-5 bg-industrial-950/40 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2 mb-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-industrial-500" size={16} />
              <input
                type="text"
                placeholder="Buscar por nombre, correo o cargo..."
                value={searchTerm}
                onChange={(e) => onSearchChange(e.target.value)}
                className="w-full bg-industrial-900 border border-industrial-700 rounded-xl py-2.5 pl-10 pr-9 text-sm text-white placeholder-industrial-500 focus:border-industrial-accent focus:ring-1 focus:ring-industrial-accent outline-none transition-all"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-industrial-500 hover:text-white text-xs p-1"
                >
                  ✕
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setIsAddingExternal(prev => !prev);
                setExtError(null);
              }}
              title="Agregar persona sin perfil en la app"
              className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold border transition-all shrink-0 ${
                isAddingExternal
                  ? 'bg-industrial-800 border-industrial-600 text-industrial-300 hover:text-white'
                  : 'bg-industrial-accent/15 border-industrial-accent/40 text-industrial-accent hover:bg-industrial-accent hover:text-white'
              }`}
            >
              {isAddingExternal ? <X size={15} /> : <UserPlus size={15} />}
              <span className="hidden sm:inline">{isAddingExternal ? 'Cancelar' : 'Agregar externo'}</span>
            </button>
          </div>

          {extFeedback && (
            <div className="mb-3 px-3 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs">
              {extFeedback}
            </div>
          )}

          {isAddingExternal && (
            <form
              onSubmit={handleSubmitExternal}
              className="mb-3.5 p-3.5 rounded-xl bg-industrial-800/70 border border-industrial-700/80 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <Mail size={13} className="text-industrial-accent" />
                  Nuevo destinatario externo (sin usuario en el App)
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Nombre completo"
                  value={extName}
                  onChange={(e) => setExtName(e.target.value)}
                  disabled={isSubmittingExt}
                  className="w-full bg-industrial-900 border border-industrial-700 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-400 focus:border-industrial-accent focus:ring-1 focus:ring-industrial-accent outline-none"
                />
                <input
                  type="email"
                  placeholder="correo@ejemplo.com"
                  value={extEmail}
                  onChange={(e) => setExtEmail(e.target.value)}
                  disabled={isSubmittingExt}
                  className="w-full bg-industrial-900 border border-industrial-700 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-400 focus:border-industrial-accent focus:ring-1 focus:ring-industrial-accent outline-none"
                />
              </div>
              {extError && (
                <p className="text-xs text-red-400">{extError}</p>
              )}
              <div className="flex justify-end gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddingExternal(false);
                    setExtError(null);
                  }}
                  disabled={isSubmittingExt}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-industrial-400 hover:text-white hover:bg-industrial-800 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingExt}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-industrial-accent hover:bg-blue-600 text-white transition-all disabled:opacity-50"
                >
                  {isSubmittingExt ? <Loader2 size={13} className="animate-spin" /> : <UserPlus size={13} />}
                  {isSubmittingExt ? 'Agregando...' : 'Agregar'}
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="max-h-64 overflow-y-auto custom-scrollbar space-y-1.5 pr-1 flex-1">
          {filteredRecipients.length > 0 ? (
            filteredRecipients.map(recipient => {
              const isSelected = recipient.isExternal
                ? selectedExternalIds.has(recipient.id)
                : selectedUserIds.has(recipient.id);

              return (
                <div
                  key={`${recipient.isExternal ? 'ext' : 'usr'}-${recipient.id}`}
                  onClick={() =>
                    recipient.isExternal
                      ? onToggleExternal(recipient.id)
                      : onToggleUser(recipient.id)
                  }
                  className={`flex items-center justify-between p-3 rounded-xl cursor-pointer transition-all duration-150 ${
                    isSelected
                      ? 'bg-industrial-accent/15 border border-industrial-accent/40 shadow-sm'
                      : 'hover:bg-industrial-800/80 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1 mr-3">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center border shrink-0 ${
                        recipient.isExternal
                          ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                          : 'bg-industrial-800/90 text-industrial-400 border-industrial-700/80'
                      }`}
                    >
                      {recipient.isExternal ? <Mail size={15} /> : <UserIcon size={16} />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-white truncate">
                          {recipient.full_name}
                        </span>
                        {recipient.isExternal && (
                          <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 shrink-0">
                            Externo
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-industrial-400 truncate">
                        {recipient.email}
                        {recipient.roleName ? ` • ${recipient.roleName}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {recipient.isExternal && (
                      <button
                        type="button"
                        onClick={(e) => handleRemoveExternal(e, recipient.id)}
                        disabled={deletingId === recipient.id}
                        title="Eliminar destinatario externo"
                        className="p-1.5 rounded-lg text-industrial-500 hover:text-red-400 hover:bg-red-500/10 transition-colors disabled:opacity-50"
                      >
                        {deletingId === recipient.id ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Trash2 size={14} />
                        )}
                      </button>
                    )}
                    <div className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-all ${
                      isSelected
                        ? 'bg-industrial-accent border-industrial-accent text-white scale-105'
                        : 'border-industrial-600 bg-industrial-900'
                    }`}>
                      {isSelected && <Check size={14} strokeWidth={3} />}
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="text-center py-10 text-industrial-500 italic text-sm">
              No se encontraron destinatarios coincidentes.
            </div>
          )}
        </div>

        <div className="mt-3.5 pt-3 border-t border-industrial-800/60 flex items-center justify-between text-xs text-industrial-400">
          <span>
            {filteredRecipients.length} de {combinedRecipients.length} destinatarios
            {externalRecipients.length > 0 && (
              <span className="text-amber-400/80">
                {' '}({externalRecipients.length} {externalRecipients.length === 1 ? 'externo' : 'externos'})
              </span>
            )}
          </span>
          <span className="font-medium text-industrial-300">
            {totalSelectedCount} activo{totalSelectedCount === 1 ? '' : 's'}
          </span>
        </div>
      </div>
    </div>
  );
};

export const NotificationSettings = () => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [initialData, setInitialData] = useState<UserProfile[]>([]);
  const [externalRecipients, setExternalRecipients] = useState<ExternalNotificationRecipient[]>([]);
  const [initialExternalData, setInitialExternalData] = useState<ExternalNotificationRecipient[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [selections, setSelections] = useState<Record<AlertType, Set<string>>>({
    alerts_rmant02: new Set(),
    alerts_rmant05: new Set(),
    low_stock: new Set(),
    pending_approvals: new Set(),
  });

  const [externalSelections, setExternalSelections] = useState<Record<AlertType, Set<string>>>({
    alerts_rmant02: new Set(),
    alerts_rmant05: new Set(),
    low_stock: new Set(),
    pending_approvals: new Set(),
  });

  const [searchTerms, setSearchTerms] = useState<Record<AlertType, string>>({
    alerts_rmant02: '',
    alerts_rmant05: '',
    low_stock: '',
    pending_approvals: '',
  });

  useEffect(() => {
    const loadData = async () => {
      try {
        const [allUsers, externals] = await Promise.all([
          UserSupabaseService.getUsersWithPreferences(),
          UserSupabaseService.getExternalNotificationRecipients().catch(err => {
            console.warn('Could not load external notification recipients:', err);
            return [] as ExternalNotificationRecipient[];
          })
        ]);

        const isSuperAdmin = currentUser?.email?.toLowerCase().trim() === 'beracasa@gmail.com';
        const activeUsers = allUsers.filter(u => u.status !== 'INACTIVE');
        const visibleUsers = isSuperAdmin
          ? activeUsers
          : activeUsers.filter(u =>
              u.email?.toLowerCase().trim() !== 'beracasa@gmail.com' &&
              u.full_name?.toLowerCase().trim() !== 'admin coreflow'
            );

        setUsers(visibleUsers);
        setInitialData(JSON.parse(JSON.stringify(visibleUsers)));

        setExternalRecipients(externals);
        setInitialExternalData(JSON.parse(JSON.stringify(externals)));

        // Initialize selections from DB for app users
        const newSelections = {
          alerts_rmant02: new Set<string>(),
          alerts_rmant05: new Set<string>(),
          low_stock: new Set<string>(),
          pending_approvals: new Set<string>(),
        };

        visibleUsers.forEach(u => {
          if (u.notification_preferences?.alerts_rmant02) newSelections.alerts_rmant02.add(u.id);
          if (u.notification_preferences?.alerts_rmant05) newSelections.alerts_rmant05.add(u.id);
          if (u.notification_preferences?.low_stock) newSelections.low_stock.add(u.id);
          if (u.notification_preferences?.pending_approvals) newSelections.pending_approvals.add(u.id);
        });

        setSelections(newSelections);

        // Initialize selections from DB for external recipients
        const newExtSelections = {
          alerts_rmant02: new Set<string>(),
          alerts_rmant05: new Set<string>(),
          low_stock: new Set<string>(),
          pending_approvals: new Set<string>(),
        };

        externals.forEach(r => {
          if (r.notification_preferences?.alerts_rmant02) newExtSelections.alerts_rmant02.add(r.id);
          if (r.notification_preferences?.alerts_rmant05) newExtSelections.alerts_rmant05.add(r.id);
          if (r.notification_preferences?.low_stock) newExtSelections.low_stock.add(r.id);
          if (r.notification_preferences?.pending_approvals) newExtSelections.pending_approvals.add(r.id);
        });

        setExternalSelections(newExtSelections);
      } catch (err) {
        console.error('Error loading notification recipients:', err);
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, [currentUser?.email]);

  const handleToggleUser = (type: AlertType, userId: string) => {
    setSelections(prev => {
      const next = new Set(prev[type]);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return { ...prev, [type]: next };
    });
  };

  const handleToggleExternal = (type: AlertType, recipientId: string) => {
    setExternalSelections(prev => {
      const next = new Set(prev[type]);
      if (next.has(recipientId)) next.delete(recipientId);
      else next.add(recipientId);
      return { ...prev, [type]: next };
    });
  };

  const handleAddExternal = async (
    alertType: AlertType,
    fullName: string,
    email: string
  ): Promise<{ ok: boolean; message?: string }> => {
    const normalizedEmail = email.trim().toLowerCase();

    // Check if email already belongs to an app user
    const existingAppUser = users.find(u => u.email.trim().toLowerCase() === normalizedEmail);
    if (existingAppUser) {
      setSelections(prev => {
        const next = new Set(prev[alertType]);
        next.add(existingAppUser.id);
        return { ...prev, [alertType]: next };
      });
      return {
        ok: true,
        message: `${existingAppUser.full_name} ya tiene usuario en el App y fue seleccionado. Haz clic en "Guardar Preferencias" para confirmar.`
      };
    }

    // Check if email already exists as an external recipient
    const existingExternal = externalRecipients.find(
      r => r.email.trim().toLowerCase() === normalizedEmail
    );
    if (existingExternal) {
      setExternalSelections(prev => {
        const next = new Set(prev[alertType]);
        next.add(existingExternal.id);
        return { ...prev, [alertType]: next };
      });
      return {
        ok: true,
        message: `${existingExternal.full_name} ya estaba registrado como externo y fue seleccionado. Haz clic en "Guardar Preferencias" para confirmar.`
      };
    }

    const initialPrefs: NotificationPreferences = {
      alerts_rmant02: alertType === 'alerts_rmant02',
      alerts_rmant05: alertType === 'alerts_rmant05',
      low_stock: alertType === 'low_stock',
      pending_approvals: alertType === 'pending_approvals',
    };

    try {
      const created = await UserSupabaseService.addExternalNotificationRecipient({
        full_name: fullName,
        email: normalizedEmail,
        notification_preferences: initialPrefs
      });

      setExternalRecipients(prev => [...prev, created]);
      setInitialExternalData(prev => [...prev, JSON.parse(JSON.stringify(created))]);
      setExternalSelections(prev => {
        const next = new Set(prev[alertType]);
        next.add(created.id);
        return { ...prev, [alertType]: next };
      });

      return {
        ok: true,
        message: `${created.full_name} agregado y activado para esta alerta.`
      };
    } catch (err: any) {
      console.error('Error adding external recipient:', err);
      const isDuplicate = err?.code === '23505';
      return {
        ok: false,
        message: isDuplicate
          ? 'Este correo electrónico ya está registrado.'
          : 'No se pudo agregar el destinatario externo. Verifica tu conexión o permisos.'
      };
    }
  };

  const handleDeleteExternal = async (recipient: ExternalNotificationRecipient) => {
    try {
      await UserSupabaseService.deleteExternalNotificationRecipient(recipient.id);

      setExternalRecipients(prev => prev.filter(r => r.id !== recipient.id));
      setInitialExternalData(prev => prev.filter(r => r.id !== recipient.id));
      setExternalSelections(prev => {
        const next = {
          alerts_rmant02: new Set(prev.alerts_rmant02),
          alerts_rmant05: new Set(prev.alerts_rmant05),
          low_stock: new Set(prev.low_stock),
          pending_approvals: new Set(prev.pending_approvals),
        };
        next.alerts_rmant02.delete(recipient.id);
        next.alerts_rmant05.delete(recipient.id);
        next.low_stock.delete(recipient.id);
        next.pending_approvals.delete(recipient.id);
        return next;
      });
    } catch (err) {
      console.error('Error deleting external recipient:', err);
      alert('No se pudo eliminar el destinatario externo.');
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const userUpdates: { userId: string; preferences: NotificationPreferences }[] = [];
      const externalUpdates: { recipientId: string; preferences: NotificationPreferences }[] = [];

      // Check changes for app users
      users.forEach(user => {
        const newPrefs: NotificationPreferences = {
          alerts_rmant02: selections.alerts_rmant02.has(user.id),
          alerts_rmant05: selections.alerts_rmant05.has(user.id),
          low_stock: selections.low_stock.has(user.id),
          pending_approvals: selections.pending_approvals.has(user.id)
        };

        const oldPrefs = initialData.find(u => u.id === user.id)?.notification_preferences || {
          alerts_rmant02: false,
          alerts_rmant05: false,
          low_stock: false,
          pending_approvals: false
        };

        const changed =
          newPrefs.alerts_rmant02 !== oldPrefs.alerts_rmant02 ||
          newPrefs.alerts_rmant05 !== oldPrefs.alerts_rmant05 ||
          newPrefs.low_stock !== oldPrefs.low_stock ||
          newPrefs.pending_approvals !== oldPrefs.pending_approvals;

        if (changed) {
          userUpdates.push({ userId: user.id, preferences: newPrefs });
        }
      });

      // Check changes for external recipients
      externalRecipients.forEach(recipient => {
        const newPrefs: NotificationPreferences = {
          alerts_rmant02: externalSelections.alerts_rmant02.has(recipient.id),
          alerts_rmant05: externalSelections.alerts_rmant05.has(recipient.id),
          low_stock: externalSelections.low_stock.has(recipient.id),
          pending_approvals: externalSelections.pending_approvals.has(recipient.id)
        };

        const oldPrefs = initialExternalData.find(r => r.id === recipient.id)?.notification_preferences || {
          alerts_rmant02: false,
          alerts_rmant05: false,
          low_stock: false,
          pending_approvals: false
        };

        const changed =
          newPrefs.alerts_rmant02 !== oldPrefs.alerts_rmant02 ||
          newPrefs.alerts_rmant05 !== oldPrefs.alerts_rmant05 ||
          newPrefs.low_stock !== oldPrefs.low_stock ||
          newPrefs.pending_approvals !== oldPrefs.pending_approvals;

        if (changed) {
          externalUpdates.push({ recipientId: recipient.id, preferences: newPrefs });
        }
      });

      const totalUpdates = userUpdates.length + externalUpdates.length;

      if (totalUpdates > 0) {
        const promises: Promise<void>[] = [];
        if (userUpdates.length > 0) {
          promises.push(UserSupabaseService.bulkUpdateNotificationPreferences(userUpdates));
        }
        if (externalUpdates.length > 0) {
          promises.push(UserSupabaseService.bulkUpdateExternalNotificationPreferences(externalUpdates));
        }
        await Promise.all(promises);

        // Sync initial data with saved state
        setInitialData(JSON.parse(JSON.stringify(users.map(u => ({
          ...u,
          notification_preferences: {
            alerts_rmant02: selections.alerts_rmant02.has(u.id),
            alerts_rmant05: selections.alerts_rmant05.has(u.id),
            low_stock: selections.low_stock.has(u.id),
            pending_approvals: selections.pending_approvals.has(u.id)
          }
        })))));

        setInitialExternalData(JSON.parse(JSON.stringify(externalRecipients.map(r => ({
          ...r,
          notification_preferences: {
            alerts_rmant02: externalSelections.alerts_rmant02.has(r.id),
            alerts_rmant05: externalSelections.alerts_rmant05.has(r.id),
            low_stock: externalSelections.low_stock.has(r.id),
            pending_approvals: externalSelections.pending_approvals.has(r.id)
          }
        })))));

        alert(`Se han actualizado ${totalUpdates} ${totalUpdates === 1 ? 'destinatario' : 'destinatarios'} exitosamente.`);
      } else {
        alert('No se detectaron cambios para guardar.');
      }
    } catch (err) {
      console.error('Error saving massive updates:', err);
      alert('Error al guardar los cambios masivos.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col justify-center items-center h-96 text-industrial-400">
        <Loader2 className="animate-spin mb-4" size={40} />
        <span className="font-medium">Cargando gestión de notificaciones...</span>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto mt-6 animate-fadeIn pb-20">
      <div className="bg-industrial-800 border border-industrial-700 rounded-2xl p-8 shadow-2xl relative">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8 pb-6 border-b border-industrial-700">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-industrial-accent/20 text-industrial-accent rounded-xl">
              <Bell size={32} />
            </div>
            <div>
              <h3 className="text-2xl font-black text-white tracking-tight">Gestión Administrativa de Alertas</h3>
              <p className="text-industrial-400 mt-1">
                Asigna qué usuarios del sistema o personas externas recibirán cada tipo de notificación por correo.
              </p>
            </div>
          </div>

          <button
            onClick={handleSave}
            disabled={isSaving}
            className="flex items-center justify-center gap-2 bg-industrial-accent hover:bg-blue-600 px-8 py-3 rounded-xl text-white font-bold transition-all shadow-lg hover:shadow-industrial-accent/20 disabled:opacity-50 active:scale-95"
          >
            {isSaving ? <Loader2 size={20} className="animate-spin" /> : <Save size={20} />}
            {isSaving ? 'Aplicando cambios masivos...' : 'Guardar Preferencias'}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <AlertSection
            alertType="alerts_rmant02"
            title="Preventivo (R-MANT-02)"
            description="Reciben una alerta cuando se programa o genera un mantenimiento preventivo."
            icon={<Wrench size={24} />}
            iconBg="bg-emerald-900/40"
            iconColor="text-emerald-400"
            users={users}
            externalRecipients={externalRecipients}
            selectedUserIds={selections.alerts_rmant02}
            selectedExternalIds={externalSelections.alerts_rmant02}
            searchTerm={searchTerms.alerts_rmant02}
            onSearchChange={(val) => setSearchTerms(s => ({ ...s, alerts_rmant02: val }))}
            onToggleUser={(id) => handleToggleUser('alerts_rmant02', id)}
            onToggleExternal={(id) => handleToggleExternal('alerts_rmant02', id)}
            onAddExternal={handleAddExternal}
            onDeleteExternal={handleDeleteExternal}
          />

          <AlertSection
            alertType="alerts_rmant05"
            title="Correctivo (R-MANT-05)"
            description="Reciben una alerta cuando se genera una solicitud de un mantenimiento correctivo."
            icon={<AlertTriangle size={24} />}
            iconBg="bg-red-900/40"
            iconColor="text-red-400"
            users={users}
            externalRecipients={externalRecipients}
            selectedUserIds={selections.alerts_rmant05}
            selectedExternalIds={externalSelections.alerts_rmant05}
            searchTerm={searchTerms.alerts_rmant05}
            onSearchChange={(val) => setSearchTerms(s => ({ ...s, alerts_rmant05: val }))}
            onToggleUser={(id) => handleToggleUser('alerts_rmant05', id)}
            onToggleExternal={(id) => handleToggleExternal('alerts_rmant05', id)}
            onAddExternal={handleAddExternal}
            onDeleteExternal={handleDeleteExternal}
          />

          <AlertSection
            alertType="low_stock"
            title="Bajo Stock"
            description="Reciben avisos cuando un repuesto está por debajo del stock mínimo."
            icon={<Package size={24} />}
            iconBg="bg-orange-900/40"
            iconColor="text-orange-400"
            users={users}
            externalRecipients={externalRecipients}
            selectedUserIds={selections.low_stock}
            selectedExternalIds={externalSelections.low_stock}
            searchTerm={searchTerms.low_stock}
            onSearchChange={(val) => setSearchTerms(s => ({ ...s, low_stock: val }))}
            onToggleUser={(id) => handleToggleUser('low_stock', id)}
            onToggleExternal={(id) => handleToggleExternal('low_stock', id)}
            onAddExternal={handleAddExternal}
            onDeleteExternal={handleDeleteExternal}
          />

          <AlertSection
            alertType="pending_approvals"
            title="Cierre Mantenimientos"
            description="Reciben una notificación por correo con el resumen completo cuando se cierra una orden de mantenimiento preventivo (R-MANT-02) o correctivo (R-MANT-05)."
            icon={<CheckSquare size={24} />}
            iconBg="bg-blue-900/40"
            iconColor="text-blue-400"
            users={users}
            externalRecipients={externalRecipients}
            selectedUserIds={selections.pending_approvals}
            selectedExternalIds={externalSelections.pending_approvals}
            searchTerm={searchTerms.pending_approvals}
            onSearchChange={(val) => setSearchTerms(s => ({ ...s, pending_approvals: val }))}
            onToggleUser={(id) => handleToggleUser('pending_approvals', id)}
            onToggleExternal={(id) => handleToggleExternal('pending_approvals', id)}
            onAddExternal={handleAddExternal}
            onDeleteExternal={handleDeleteExternal}
          />
        </div>

        {isSaving && (
          <div className="absolute inset-0 bg-industrial-950/60 backdrop-blur-sm flex items-center justify-center z-50 rounded-2xl">
            <div className="bg-industrial-800 p-8 rounded-xl border border-industrial-700 shadow-2xl flex flex-col items-center">
              <Loader2 className="animate-spin text-industrial-accent mb-4" size={48} />
              <h4 className="text-white font-bold text-lg">Guardando cambios masivos</h4>
              <p className="text-industrial-400 text-sm mt-2">Estamos actualizando las preferencias de notificación en la base de datos...</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
