import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, finalize, throwError } from 'rxjs';
import { AuthService } from '../../services/auth-service';

export const refreshInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.url.includes('/auth/')) {
    return next(req);
  }

  const srvAuth = inject(AuthService);

  return next(req).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        srvAuth.doLoggOut();
      }
      return throwError(() => error);
    }),
    finalize(() => {
      if (srvAuth.sesionVencida()) {
        srvAuth.loggout();
      } else {
        srvAuth.refreshSession().subscribe();
      }
    })
  );
};
