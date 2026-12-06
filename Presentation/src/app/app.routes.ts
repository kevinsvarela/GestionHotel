import { Routes } from '@angular/router';
import { authGuard } from './shared/helpers/guards/auth-guard';
import { Roles } from './shared/models/roles';

//Permisos de la parte administrativa (el rol cliente no entra a la web por ahora)
const personal = [Roles.Admin, Roles.Recepcionista];
const soloAdmin = [Roles.Admin];

export const routes: Routes = [
  { path: 'login',
    loadComponent: () => import('./components/login-component/login-component')
      .then(m => m.LoginComponent)
  },
  { path: 'home',
    canActivate: [authGuard], data: {roles: personal},
    loadComponent: () => import('./components/home-component/home-component')
      .then(m => m.HomeComponent)
  },

  //Reservas (módulo principal)
  { path: 'reserva',
    canActivate: [authGuard], data: {roles: personal},
    loadComponent: () => import('./components/reserva-component/reserva-component')
      .then(m => m.ReservaComponent)
  },
  { path: 'escanear-reserva',
    canActivate: [authGuard], data: {roles: personal},
    loadComponent: () => import('./components/escanear-reserva-component/escanear-reserva-component')
      .then(m => m.EscanearReservaComponent)
  },
  { path: 'reserva-tour',
    canActivate: [authGuard], data: {roles: personal},
    loadComponent: () => import('./components/reserva-tour-component/reserva-tour-component')
      .then(m => m.ReservaTourComponent)
  },
  { path: 'pago',
    canActivate: [authGuard], data: {roles: personal},
    loadComponent: () => import('./components/pago-component/pago-component')
      .then(m => m.PagoComponent)
  },

  //Hospedaje
  { path: 'habitacion',
    canActivate: [authGuard], data: {roles: personal},
    loadComponent: () => import('./components/habitacion-component/habitacion-component')
      .then(m => m.HabitacionComponent)
  },
  { path: 'mapa-disponibilidad',
    canActivate: [authGuard], data: {roles: personal},
    loadComponent: () => import('./components/mapa-disponibilidad-component/mapa-disponibilidad-component')
      .then(m => m.MapaDisponibilidadComponent)
  },
  { path: 'tipo-habitacion',
    canActivate: [authGuard], data: {roles: soloAdmin},
    loadComponent: () => import('./components/tipo-habitacion-component/tipo-habitacion-component')
      .then(m => m.TipoHabitacionComponent)
  },
  { path: 'servicio-habitacion',
    canActivate: [authGuard], data: {roles: soloAdmin},
    loadComponent: () => import('./components/servicio-habitacion-component/servicio-habitacion-component')
      .then(m => m.ServicioHabitacionComponent)
  },

  //Tours
  { path: 'tour',
    canActivate: [authGuard], data: {roles: personal},
    loadComponent: () => import('./components/tour-component/tour-component')
      .then(m => m.TourComponent)
  },
  { path: 'tour-programado',
    canActivate: [authGuard], data: {roles: personal},
    loadComponent: () => import('./components/tour-programado-component/tour-programado-component')
      .then(m => m.TourProgramadoComponent)
  },
  { path: 'guia',
    canActivate: [authGuard], data: {roles: soloAdmin},
    loadComponent: () => import('./components/guia-component/guia-component')
      .then(m => m.GuiaComponent)
  },
  { path: 'idioma',
    canActivate: [authGuard], data: {roles: soloAdmin},
    loadComponent: () => import('./components/idioma-component/idioma-component')
      .then(m => m.IdiomaComponent)
  },

  //Personas
  { path: 'cliente',
    canActivate: [authGuard], data: {roles: personal},
    loadComponent: () => import('./components/cliente-component/cliente-component')
      .then(m => m.ClienteComponent)
  },
  { path: 'usuario',
    canActivate: [authGuard], data: {roles: soloAdmin},
    loadComponent: () => import('./components/usuario-component/usuario-component')
      .then(m => m.UsuarioComponent)
  },

  //Reportes
  { path: 'reporte',
    canActivate: [authGuard], data: {roles: personal},
    loadComponent: () => import('./components/reporte-component/reporte-component')
      .then(m => m.ReporteComponent)
  },

  //Bitácora de acciones (solo el administrador)
  { path: 'bitacora',
    canActivate: [authGuard], data: {roles: soloAdmin},
    loadComponent: () => import('./components/bitacora-component/bitacora-component')
      .then(m => m.BitacoraComponent)
  },

  //Sitio web del hotel para los clientes (sin el menú del personal)
  { path: '',
    data: {sitio: true},
    loadComponent: () => import('./components/sitio-component/sitio-component')
      .then(m => m.SitioComponent),
    children: [
      { path: '', pathMatch: 'full',
        loadComponent: () => import('./components/portada-component/portada-component')
          .then(m => m.PortadaComponent)
      },
      { path: 'habitaciones/:id',
        loadComponent: () => import('./components/habitacion-detalle-component/habitacion-detalle-component')
          .then(m => m.HabitacionDetalleComponent)
      },
      { path: 'tour/:id',
        loadComponent: () => import('./components/tour-detalle-component/tour-detalle-component')
          .then(m => m.TourDetalleComponent)
      },
      { path: 'mi-perfil',
        canActivate: [authGuard], data: {roles: [Roles.Cliente]},
        loadComponent: () => import('./components/perfil-component/perfil-component')
          .then(m => m.PerfilComponent)
      },
      { path: 'mis-reservas',
        canActivate: [authGuard], data: {roles: [Roles.Cliente]},
        loadComponent: () => import('./components/mis-reservas-component/mis-reservas-component')
          .then(m => m.MisReservasComponent)
      },
    ]
  },

  { path: '403',
    loadComponent: () => import('./components/error403-component/error403-component')
      .then(m => m.Error403Component)
  },
  { path: '**',
    loadComponent: () => import('./components/error404-component/error404-component')
      .then(m => m.Error404Component)
  },
];
