import { Component, computed, inject } from '@angular/core';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../shared/services/auth-service';
import { Roles } from '../../shared/models/roles';

@Component({
  imports: [RouterModule, MatIconModule],
  selector: 'app-error404-component',
  styleUrl: './error404-component.css',
  templateUrl: './error404-component.html',
})
export class Error404Component {
  private readonly srvAuth = inject(AuthService);

  readonly inicio = computed(() => {
    const usuario = this.srvAuth.userActualS();
    return this.srvAuth.isLoggedIn() && Number(usuario.rol_id) !== Roles.Cliente ? '/home' : '/';
  });
}
