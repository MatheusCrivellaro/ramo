package bio.ramo.api.domain;

import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Hashtable;
import java.util.Set;
import java.util.stream.Collectors;
import javax.naming.Context;
import javax.naming.NamingException;
import javax.naming.directory.Attribute;
import javax.naming.directory.InitialDirContext;
import org.springframework.stereotype.Component;

/** IPs e registros TXT de um host; vazio se não resolve. Separado para os testes não dependerem de DNS. */
@Component
public class HostResolver {
    public Set<String> resolve(String host) {
        try {
            return Arrays.stream(InetAddress.getAllByName(host))
                    .map(InetAddress::getHostAddress).collect(Collectors.toSet());
        } catch (UnknownHostException e) {
            return Set.of();
        }
    }

    public Set<String> txt(String name) {
        var env = new Hashtable<String, String>();
        env.put(Context.INITIAL_CONTEXT_FACTORY, "com.sun.jndi.dns.DnsContextFactory");
        env.put("com.sun.jndi.dns.timeout.initial", "2000");
        env.put("com.sun.jndi.dns.timeout.retries", "2");
        try {
            var dns = new InitialDirContext(env);
            try {
                Attribute records = dns.getAttributes(name, new String[] { "TXT" }).get("TXT");
                Set<String> values = new HashSet<>();
                for (int i = 0; records != null && i < records.size(); i++) {
                    values.add(String.valueOf(records.get(i)).replace("\"", "").trim());
                }
                return values;
            } finally {
                dns.close();
            }
        } catch (NamingException e) {
            return Set.of();
        }
    }
}
