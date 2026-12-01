
import { supabase } from './supabaseClient';
import { UserProfile, UserRole, ExternalNotificationRecipient, NotificationPreferences } from '../../types';

async function parseEdgeFunctionError(error: any): Promise<Error> {
  let message = error?.message || String(error);
  if (error && error.context && typeof error.context.text === 'function') {
    try {
      const text = await error.context.text();
      const parsed = JSON.parse(text);
      if (parsed && parsed.error) {
        message = parsed.error;
      }
    } catch (_) {
      // Ignore parsing errors
    }
  }
  return new Error(message);
}

export const UserSupabaseService = {
  // Helper to check if current logged in session is the super admin (beracasa@gmail.com)
  async isCurrentSuperAdmin(): Promise<boolean> {
    if (import.meta.env.VITE_USE_MOCK === 'true') {
      const stored = localStorage.getItem('coreflow_mock_session');
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          return parsed.email?.toLowerCase().trim() === 'beracasa@gmail.com';
        } catch (_) {}
      }
      return false;
    }

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user?.email?.toLowerCase().trim() === 'beracasa@gmail.com') {
        return true;
      }
    } catch (_) {}

    // Fallback: check localStorage supabase auth token keys
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.startsWith('sb-') || key.includes('auth-token'))) {
          const val = localStorage.getItem(key);
          if (val && val.includes('beracasa@gmail.com')) {
            const parsed = JSON.parse(val);
            const email = parsed?.user?.email || parsed?.currentUser?.email;
            if (email?.toLowerCase().trim() === 'beracasa@gmail.com') {
              return true;
            }
          }
        }
      }
    } catch (_) {}

    return false;
  },

  // Get all users (profiles) with notification preferences
  async getUsersWithPreferences(): Promise<UserProfile[]> {
    if (import.meta.env.VITE_USE_MOCK === 'true') {
      const allUsers = await this.getUsers();
      return allUsers.filter(u => u.status !== 'INACTIVE');
    }

    const isSuperAdmin = await this.isCurrentSuperAdmin();

    const { data, error } = await supabase
      .from('profiles')
      .select('id, email, full_name, job_title, role, role_id, tenant_id, status, notification_preferences, app_roles(name)')
      .order('full_name');

    if (error) throw error;

    const activeData = (data || []).filter((p: any) => p.status !== 'INACTIVE');

    const filteredData = isSuperAdmin
      ? activeData
      : activeData.filter((p: any) => 
          p.email?.toLowerCase().trim() !== 'beracasa@gmail.com' &&
          p.full_name?.toLowerCase().trim() !== 'admin coreflow'
        );

    return filteredData.map((p: any) => ({
      id: p.id,
      email: p.email,
      full_name: p.full_name || '',
      role: p.role_id || p.role,
      roleName: (Array.isArray(p.app_roles) ? p.app_roles[0]?.name : p.app_roles?.name) || p.role,
      job_title: p.job_title || '',
      tenant_id: p.tenant_id,
      status: p.status,
      notification_preferences: {
        alerts_rmant02: p.notification_preferences?.alerts_rmant02 ?? false,
        alerts_rmant05: p.notification_preferences?.alerts_rmant05 ?? false,
        low_stock: p.notification_preferences?.low_stock ?? false,
        pending_approvals: p.notification_preferences?.pending_approvals ?? false
      }
    }));
  },

  // Get all users (profiles)
  async getUsers(): Promise<UserProfile[]> {
    const isSuperAdmin = await this.isCurrentSuperAdmin();

    if (import.meta.env.VITE_USE_MOCK === 'true') {
      const stored = localStorage.getItem('coreflow_mock_users');
      let usersList: UserProfile[] = [];
      if (stored) {
        usersList = JSON.parse(stored);
      } else {
        const initialUsers: UserProfile[] = [
          {
            id: 'mock-user-admin',
            email: 'beracasa@gmail.com',
            full_name: 'BERACASA',
            role: 'ADMIN_SOLICITANTE',
            job_title: 'Plant Manager',
            tenant_id: 'default-tenant',
            status: 'ACTIVE',
            specialties: ['SACMI', 'Electrical'],
            company_code: 'COMP-1'
          },
          {
            id: 'mock-user-tech-1',
            email: 'juan@example.com',
            full_name: 'Juan Perez',
            role: 'TECNICO_MANT',
            job_title: 'Mechanic',
            tenant_id: 'default-tenant',
            status: 'ACTIVE',
            specialties: ['Hydraulics'],
            company_code: 'COMP-1'
          }
        ];
        localStorage.setItem('coreflow_mock_users', JSON.stringify(initialUsers));
        usersList = initialUsers;
      }

      if (!isSuperAdmin) {
        return usersList.filter(u => 
          u.email?.toLowerCase().trim() !== 'beracasa@gmail.com' &&
          u.full_name?.toLowerCase().trim() !== 'admin coreflow'
        );
      }
      return usersList;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('*, app_roles(name)')
      .order('full_name');

    if (error) throw error;

    const filteredData = isSuperAdmin
      ? data
      : data.filter((p: any) => 
          p.email?.toLowerCase().trim() !== 'beracasa@gmail.com' &&
          p.full_name?.toLowerCase().trim() !== 'admin coreflow'
        );

    // Map snake_case DB to camelCase UI if needed, or keep as is if types match
    return filteredData.map((p: any) => ({
      id: p.id,
      email: p.email,
      full_name: p.full_name || '',
      role: p.role_id || p.role, // map role_id from DB to role in UI. Fallback to role if migration is partial.
      roleName: (Array.isArray(p.app_roles) ? p.app_roles[0]?.name : p.app_roles?.name) || p.role,
      job_title: p.job_title || '',
      tenant_id: p.tenant_id,
      status: p.status,
      // Handle array or null
      specialties: p.specialties || [],
      avatar_url: p.avatar_url,
      company_code: p.company_code // New field
    }));
  },

  // Invite user (Mock implementation for now as Supabase Invite requires Admin API)
  // For now we just create a profile row if we want to "reserve" a spot, or we skipping auth
  // In a real app we'd call an Edge Function to supabase.auth.admin.inviteUserByEmail
  async inviteUser(email: string, fullName: string, role: string, jobTitle: string, companyCode?: string, tenantId?: string): Promise<UserProfile> {
    if (import.meta.env.VITE_USE_MOCK === 'true') {
      const users = await this.getUsers();
      const newUser: UserProfile = {
        id: 'mock-invited-' + Math.random().toString(36).substr(2, 9),
        email,
        full_name: fullName,
        role: role as UserRole,
        job_title: jobTitle,
        tenant_id: tenantId || 'default-tenant',
        status: 'INVITED',
        specialties: [],
        company_code: companyCode
      };
      users.push(newUser);
      localStorage.setItem('coreflow_mock_users', JSON.stringify(users));
      return newUser;
    }

    console.log(`[UserSupabaseService] Inviting user: ${email} with role: ${role}, tenant: ${tenantId}`);
    
    // Call the Edge Function to send the invitation
    const { data, error } = await supabase.functions.invoke('invite-user', {
      body: { email, fullName, roleId: role, tenantId }
    });

    if (error) {
      console.error("[UserSupabaseService] Invitation error:", error);
      throw await parseEdgeFunctionError(error);
    }

    console.log("[UserSupabaseService] Invitation successful:", data);

    // Return the created user profile (from the function's response)
    const invitedUser = data.user;
    
    return {
      id: invitedUser.id,
      email: invitedUser.email,
      full_name: fullName,
      role: role as UserRole,
      job_title: jobTitle,
      tenant_id: 'primary',
      status: 'INVITED',
      specialties: [],
      company_code: companyCode
    };
  },

  async inviteUserWithPassword(email: string, fullName: string, roleId: string, jobTitle?: string, companyCode?: string, tenantId?: string, specialties?: string[]): Promise<any> {
    if (import.meta.env.VITE_USE_MOCK === 'true') {
      const users = await this.getUsers();
      const newUser: UserProfile = {
        id: 'mock-user-' + Math.random().toString(36).substr(2, 9),
        email,
        full_name: fullName,
        role: roleId,
        job_title: jobTitle || 'Technician',
        tenant_id: tenantId || 'default-tenant',
        status: 'INVITED',
        specialties: specialties || [],
        company_code: companyCode
      };
      users.push(newUser);
      localStorage.setItem('coreflow_mock_users', JSON.stringify(users));
      return { user: newUser };
    }

    console.log(`[UserSupabaseService] Inviting user with password: ${email}`);
    
    // Call the NEW Edge Function
    const { data, error } = await supabase.functions.invoke('create-user-admin', {
      body: { email, fullName, roleId, jobTitle, companyCode, tenantId, specialties }
    });

    if (error) {
      console.error("Error nativo de invoke:", error);
      throw await parseEdgeFunctionError(error);
    }

    if (data && data.error) {
      throw new Error(data.error);
    }

    return data;
  },

  // Request password reset email via Edge Function (Resend) with fallback
  async requestPasswordReset(email: string, redirectTo?: string): Promise<void> {
    const cleanEmail = email.trim().toLowerCase();
    const targetRedirect = redirectTo || `${window.location.origin}/change-password`;

    if (import.meta.env.VITE_USE_MOCK === 'true') {
      console.log(`[Mock Mode] Password reset requested for ${cleanEmail} -> ${targetRedirect}`);
      return;
    }

    console.log(`[UserSupabaseService] Requesting password reset for: ${cleanEmail}`);

    const { data, error } = await supabase.functions.invoke('create-user-admin', {
      body: {
        action: 'reset_password',
        email: cleanEmail,
        redirectTo: targetRedirect,
      }
    });

    if (error) {
      const parsedErr = await parseEdgeFunctionError(error);
      // Fallback to native Supabase Auth reset if the Edge Function hasn't been deployed with reset_password yet
      if (parsedErr.message.includes('Faltan campos requeridos')) {
        console.warn('[UserSupabaseService] Edge Function aún no actualizada con reset_password, usando fallback nativo...');
        const { error: fallbackError } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: targetRedirect,
        });
        if (fallbackError) throw fallbackError;
        return;
      }
      throw parsedErr;
    }

    if (data && data.error) {
      throw new Error(data.error);
    }
  },
  // Update User Profile
  async updateUser(user: UserProfile): Promise<void> {
    if (import.meta.env.VITE_USE_MOCK === 'true') {
      const users = await this.getUsers();
      const index = users.findIndex(u => u.id === user.id);
      if (index !== -1) {
        users[index] = { ...users[index], ...user };
        localStorage.setItem('coreflow_mock_users', JSON.stringify(users));
      }
      return;
    }

    const { data, error } = await supabase
      .from('profiles')
      .update({
        full_name: user.full_name,
        role_id: user.role || null, // Direct update to profiles using `role_id`
        job_title: user.job_title,
        status: user.status,
        specialties: user.specialties || [],
        company_code: user.company_code || ''
      })
      .eq('id', user.id)
      .select();

    if (error) {
      console.error("Error updating profile:", error);
      throw error;
    }

    // Fallback via SECURITY DEFINER RPC if RLS prevented direct row update (0 rows returned)
    if (!data || data.length === 0) {
      const { error: rpcError } = await supabase.rpc('update_user_profile', {
        p_user_id: user.id,
        p_full_name: user.full_name || '',
        p_role_id: user.role || null,
        p_job_title: user.job_title || '',
        p_company_code: user.company_code || '',
        p_specialties: user.specialties || [],
        p_tenant_id: user.tenant_id || 'primary',
        p_status: user.status || 'ACTIVE',
        p_requires_password_change: user.requires_password_change ?? false
      });

      if (rpcError) {
        console.error("Error updating profile via RPC fallback:", rpcError);
        throw rpcError;
      }
    }
  },
  // Delete User (Profile)
  async deleteUser(id: string): Promise<void> {
    if (import.meta.env.VITE_USE_MOCK === 'true') {
      const users = await this.getUsers();
      const filtered = users.filter(u => u.id !== id);
      localStorage.setItem('coreflow_mock_users', JSON.stringify(filtered));
      return;
    }

    const { error } = await supabase
      .from('profiles')
      .delete()
      .eq('id', id);

    if (error) throw error;
  },

  // Request a new skill/certification
  async createSkillRequest(userId: string, skillName: string): Promise<void> {
    if (import.meta.env.VITE_USE_MOCK === 'true') {
      console.log(`[Mock Mode] Created skill request for ${userId}: ${skillName}`);
      return;
    }

    console.log(`[UserSupabaseService] Creating skill request for user ${userId}: ${skillName}`);
    const { error } = await supabase
      .from('skill_requests')
      .insert({
        user_id: userId,
        skill_name: skillName,
        status: 'PENDING'
      });

    if (error) {
      console.error("[UserSupabaseService] Skill Request creation failed:", error);
      throw error;
    }
  },

  // Update a single user's notification preferences
  async updateUserNotificationPreferences(userId: string, preferences: any): Promise<void> {
    if (import.meta.env.VITE_USE_MOCK === 'true') {
      const users = await this.getUsers();
      const index = users.findIndex(u => u.id === userId);
      if (index !== -1) {
        users[index].notification_preferences = preferences;
        localStorage.setItem('coreflow_mock_users', JSON.stringify(users));
      }
      return;
    }

    const { error } = await supabase
      .from('profiles')
      .update({ notification_preferences: preferences })
      .eq('id', userId);

    if (error) throw error;
  },

  // Bulk update notification preferences
  async bulkUpdateNotificationPreferences(updates: { userId: string, preferences: any }[]): Promise<void> {
    if (import.meta.env.VITE_USE_MOCK === 'true') {
      const users = await this.getUsers();
      updates.forEach(update => {
        const index = users.findIndex(u => u.id === update.userId);
        if (index !== -1) {
          users[index].notification_preferences = update.preferences;
        }
      });
      localStorage.setItem('coreflow_mock_users', JSON.stringify(users));
      return;
    }

    const { error } = await supabase.rpc('update_notification_preferences_bulk', {
      p_payload: updates
    });

    if (error) {
      console.error("[UserSupabaseService] Error en bulk update:", error);
      throw error;
    }
  },

  // --- EXTERNAL NOTIFICATION RECIPIENTS (Non-app users) ---

  async getExternalNotificationRecipients(): Promise<ExternalNotificationRecipient[]> {
    if (import.meta.env.VITE_USE_MOCK === 'true') {
      const stored = localStorage.getItem('coreflow_mock_external_recipients');
      return stored ? JSON.parse(stored) : [];
    }

    const { data, error } = await supabase
      .from('notification_external_recipients')
      .select('id, full_name, email, is_active, notification_preferences, created_at')
      .eq('is_active', true)
      .order('full_name');

    if (error) {
      console.error("[UserSupabaseService] Error loading external recipients:", error);
      throw error;
    }

    return (data || []).map((r: any) => ({
      id: r.id,
      full_name: r.full_name || '',
      email: r.email || '',
      is_active: r.is_active ?? true,
      created_at: r.created_at,
      notification_preferences: {
        alerts_rmant02: r.notification_preferences?.alerts_rmant02 ?? false,
        alerts_rmant05: r.notification_preferences?.alerts_rmant05 ?? false,
        low_stock: r.notification_preferences?.low_stock ?? false,
        pending_approvals: r.notification_preferences?.pending_approvals ?? false
      }
    }));
  },

  async addExternalNotificationRecipient(input: {
    full_name: string;
    email: string;
    notification_preferences: NotificationPreferences;
  }): Promise<ExternalNotificationRecipient> {
    const cleanName = input.full_name.trim();
    const cleanEmail = input.email.trim().toLowerCase();

    if (import.meta.env.VITE_USE_MOCK === 'true') {
      const current = await this.getExternalNotificationRecipients();
      const newRecipient: ExternalNotificationRecipient = {
        id: `ext-${crypto.randomUUID()}`,
        full_name: cleanName,
        email: cleanEmail,
        is_active: true,
        notification_preferences: input.notification_preferences,
        created_at: new Date().toISOString()
      };
      current.push(newRecipient);
      localStorage.setItem('coreflow_mock_external_recipients', JSON.stringify(current));
      return newRecipient;
    }

    const { data, error } = await supabase
      .from('notification_external_recipients')
      .insert({
        full_name: cleanName,
        email: cleanEmail,
        is_active: true,
        notification_preferences: input.notification_preferences
      })
      .select('id, full_name, email, is_active, notification_preferences, created_at')
      .single();

    if (error) {
      console.error("[UserSupabaseService] Error adding external recipient:", error);
      throw error;
    }

    return {
      id: data.id,
      full_name: data.full_name || '',
      email: data.email || '',
      is_active: data.is_active ?? true,
      created_at: data.created_at,
      notification_preferences: {
        alerts_rmant02: data.notification_preferences?.alerts_rmant02 ?? false,
        alerts_rmant05: data.notification_preferences?.alerts_rmant05 ?? false,
        low_stock: data.notification_preferences?.low_stock ?? false,
        pending_approvals: data.notification_preferences?.pending_approvals ?? false
      }
    };
  },

  async deleteExternalNotificationRecipient(recipientId: string): Promise<void> {
    if (import.meta.env.VITE_USE_MOCK === 'true') {
      const current = await this.getExternalNotificationRecipients();
      const filtered = current.filter(r => r.id !== recipientId);
      localStorage.setItem('coreflow_mock_external_recipients', JSON.stringify(filtered));
      return;
    }

    const { error } = await supabase
      .from('notification_external_recipients')
      .delete()
      .eq('id', recipientId);

    if (error) {
      console.error("[UserSupabaseService] Error deleting external recipient:", error);
      throw error;
    }
  },

  async bulkUpdateExternalNotificationPreferences(
    updates: { recipientId: string; preferences: NotificationPreferences }[]
  ): Promise<void> {
    if (updates.length === 0) return;

    if (import.meta.env.VITE_USE_MOCK === 'true') {
      const current = await this.getExternalNotificationRecipients();
      updates.forEach(update => {
        const index = current.findIndex(r => r.id === update.recipientId);
        if (index !== -1) {
          current[index].notification_preferences = update.preferences;
        }
      });
      localStorage.setItem('coreflow_mock_external_recipients', JSON.stringify(current));
      return;
    }

    const { error } = await supabase.rpc('update_external_notification_preferences_bulk', {
      p_payload: updates
    });

    if (error) {
      console.error("[UserSupabaseService] Error en bulk update externos:", error);
      throw error;
    }
  }
};
