/** Erreurs typées des services. Aucune ne contient de contenu de l'utilisateur. */
export class CodeInconnu extends Error { constructor() { super('CodeInconnu'); this.name = 'CodeInconnu'; } }
export class PhraseIncorrecte extends Error { constructor() { super('PhraseIncorrecte'); this.name = 'PhraseIncorrecte'; } }
export class QrInvalide extends Error { constructor() { super('QrInvalide'); this.name = 'QrInvalide'; } }
export class HorsConnexion extends Error { constructor() { super('HorsConnexion'); this.name = 'HorsConnexion'; } }
export class TropDeDemandes extends Error { constructor() { super('TropDeDemandes'); this.name = 'TropDeDemandes'; } }
export class ServiceIndisponible extends Error { constructor() { super('ServiceIndisponible'); this.name = 'ServiceIndisponible'; } }
export class CodeActivationInvalide extends Error { constructor() { super('CodeActivationInvalide'); this.name = 'CodeActivationInvalide'; } }
export class EspaceDesactive extends Error { constructor() { super('EspaceDesactive'); this.name = 'EspaceDesactive'; } }
export class FichierIllisible extends Error { constructor() { super('FichierIllisible'); this.name = 'FichierIllisible'; } }
export class FichierTropLourd extends Error { constructor() { super('FichierTropLourd'); this.name = 'FichierTropLourd'; } }
export class StockageInsuffisant extends Error { constructor() { super('StockageInsuffisant'); this.name = 'StockageInsuffisant'; } }
