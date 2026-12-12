"""Import central des modèles BizPilot pour enregistrer les tables dans Base.metadata."""

from .utilisateur import Utilisateur, RolePlateforme, RolePlateformeUtilisateur
from .entreprise import Entreprise
from .abonnement import Abonnement, Facture
from .role import Permission, RoleEntreprise, RolePermission
from .organisation import Service, Poste, MembreEntreprise
from .commercial import Client, Fournisseur
from .stock import Produit, MouvementStock
from .achat import Achat, LigneAchat
from .vente import Vente, LigneVente
from .finance import Depense
from .tache import Tache, CommentaireTache, HistoriqueTache
from .audit import JournalAudit
from .notification import Notification
from .produit_fournisseur import ProduitFournisseur