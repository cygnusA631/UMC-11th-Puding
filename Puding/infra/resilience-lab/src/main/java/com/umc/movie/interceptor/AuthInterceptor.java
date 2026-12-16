package com.umc.movie.interceptor;

import com.umc.movie.exception.ApiException;
import com.umc.movie.util.JwtUtil;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

@Component
@RequiredArgsConstructor
public class AuthInterceptor implements HandlerInterceptor {
    public static final String MEMBER_ID = AuthInterceptor.class.getName() + ".memberId";
    private final JwtUtil jwtUtil;

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        if (isPublicRequest(request)) return true;
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header == null || !header.regionMatches(true, 0, "Bearer ", 0, 7)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "AUTH401_2", "로그인이 필요한 요청입니다.");
        }
        String token = header.substring(7).trim();
        request.setAttribute(MEMBER_ID, jwtUtil.getMemberId(token));
        return true;
    }

    private boolean isPublicRequest(HttpServletRequest request) {
        String method = request.getMethod();
        String path = request.getRequestURI().substring(request.getContextPath().length());
        if ("OPTIONS".equals(method) || "/error".equals(path)) return true;
        if ("GET".equals(method) && (path.equals("/actuator/prometheus")
                || path.startsWith("/actuator/health"))) return true;
        // Swagger UI와 명세 문서만 공개한다. 실제 API의 인증은 유지한다.
        if ("GET".equals(method) && (path.equals("/docs/swagger-ui.html")
                || path.equals("/docs/openapi.json"))) return true;
        if ("POST".equals(method)) return "/auth/login".equals(path) || "/members".equals(path);
        return "GET".equals(method) && (path.startsWith("/members/email/")
                || path.startsWith("/members/nickname/") || path.matches("/members/[^/]+/ratings"));
    }
}
