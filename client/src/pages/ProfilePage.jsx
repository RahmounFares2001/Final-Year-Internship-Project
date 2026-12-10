import { useState } from 'react';
import Button from '../components/ui/Button';
import { Card, CardHeader, PageHeader } from '../components/ui/Card';
import { Field, Input } from '../components/ui/Form';
import { useAuth } from '../context/AuthContext';
import { useAction } from '../hooks/useAction';
import { authService, usersService } from '../services/auth.service';
import { ROLE_LABELS } from '../utils/constants';
import { toast } from '../utils/toast';

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const profileAction = useAction();
  const passwordAction = useAction();

  const [profile, setProfile] = useState({
    firstName: user.firstName ?? '',
    lastName: user.lastName ?? '',
    phone: user.phone ?? '',
    department: user.department ?? '',
  });
  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirm: '',
  });

  async function saveProfile(event) {
    event.preventDefault();
    const { ok, result } = await profileAction.run(
      () => usersService.updateMe(profile),
      'Profil mis à jour.',
    );
    if (ok) updateUser(result);
  }

  async function savePassword(event) {
    event.preventDefault();
    if (passwords.newPassword !== passwords.confirm) {
      toast.error('La confirmation ne correspond pas au nouveau mot de passe.');
      return;
    }
    const { ok } = await passwordAction.run(
      () =>
        authService.changePassword({
          currentPassword: passwords.currentPassword,
          newPassword: passwords.newPassword,
        }),
      'Mot de passe modifié.',
    );
    if (ok) setPasswords({ currentPassword: '', newPassword: '', confirm: '' });
  }

  return (
    <div>
      <PageHeader title="Mon profil" description={`${user.email} — ${ROLE_LABELS[user.role]}`} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Informations personnelles" />
          <form onSubmit={saveProfile} className="space-y-4 p-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Prénom" required>
                <Input
                  value={profile.firstName}
                  onChange={(e) => setProfile({ ...profile, firstName: e.target.value })}
                  required
                />
              </Field>
              <Field label="Nom" required>
                <Input
                  value={profile.lastName}
                  onChange={(e) => setProfile({ ...profile, lastName: e.target.value })}
                  required
                />
              </Field>
              <Field label="Téléphone">
                <Input
                  value={profile.phone}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                />
              </Field>
              <Field label="Service">
                <Input
                  value={profile.department}
                  onChange={(e) => setProfile({ ...profile, department: e.target.value })}
                />
              </Field>
            </div>
            <Button type="submit" disabled={profileAction.busy}>
              Enregistrer
            </Button>
          </form>
        </Card>

        <Card>
          <CardHeader title="Changer le mot de passe" />
          <form onSubmit={savePassword} className="space-y-4 p-4">
            <Field label="Mot de passe actuel" required>
              <Input
                type="password"
                autoComplete="current-password"
                value={passwords.currentPassword}
                onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
                required
              />
            </Field>
            <Field label="Nouveau mot de passe" required hint="8 caractères minimum.">
              <Input
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={passwords.newPassword}
                onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
                required
              />
            </Field>
            <Field label="Confirmer le nouveau mot de passe" required>
              <Input
                type="password"
                autoComplete="new-password"
                value={passwords.confirm}
                onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })}
                required
              />
            </Field>
            <Button type="submit" disabled={passwordAction.busy}>
              Modifier le mot de passe
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
