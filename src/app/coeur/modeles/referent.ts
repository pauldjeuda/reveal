export type Role = 'titulaire' | 'suppleant';
export interface Referent { id: string; role: Role; nom: string; fonction: string; empreinte: string }
