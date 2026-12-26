package com.aura.aurabid.config;

import org.h2.server.web.JakartaWebServlet;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.web.servlet.ServletRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@ConditionalOnProperty(name = "spring.h2.console.enabled", havingValue = "true")
public class H2ConsoleConfig {

    @Value("${spring.h2.console.path:/h2-console}")
    private String consolePath;

    @Bean
    public ServletRegistrationBean<JakartaWebServlet> h2ConsoleServlet() {
        String mapping = consolePath.endsWith("/*") ? consolePath : consolePath + "/*";
        ServletRegistrationBean<JakartaWebServlet> registration =
                new ServletRegistrationBean<>(new JakartaWebServlet(), mapping);
        registration.addInitParameter("webAllowOthers", "false");
        registration.setName("H2Console");
        registration.setLoadOnStartup(1);
        return registration;
    }
}
