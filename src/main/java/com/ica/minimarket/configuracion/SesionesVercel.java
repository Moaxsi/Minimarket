package com.ica.minimarket.configuracion;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.session.jdbc.config.annotation.web.http.EnableJdbcHttpSession;
import org.springframework.session.web.http.DefaultCookieSerializer;

@Configuration(proxyBeanMethods = false)
@Profile("vercel")
@EnableJdbcHttpSession
public class SesionesVercel {
    @Bean
    DefaultCookieSerializer cookieSesion(@Value("${server.servlet.session.cookie.secure}") boolean segura) {
        DefaultCookieSerializer cookie = new DefaultCookieSerializer();
        cookie.setCookieName("JSESSIONID");
        cookie.setUseSecureCookie(segura);
        cookie.setSameSite("Strict");
        return cookie;
    }
}
