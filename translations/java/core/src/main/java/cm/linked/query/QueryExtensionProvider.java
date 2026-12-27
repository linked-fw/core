package cm.linked.query;

/**
 * Lets the application find an extension that is on its class path or module path, as a {@link java.util.ServiceLoader}
 * service. Without it an extension is there once its {@link QueryExtension.Builder#register} has run.
 */
public interface QueryExtensionProvider {

    /** The extension, registered. */
    QueryExtension extension();
}
